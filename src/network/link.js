import { identity, paths, roomTopic, validCode, pack, unpack } from './transport.js';

// Все маршруты передают один пакет. Номер части подтверждается только после приёма.
// Повторная отправка использует новый шифротекст, но не повторяет ход.
const CHUNK = 15000;
const MAX_BYTES = 14_000_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function openLink(code, handlers, route = paths) {
  const host = code === null;
  let me, transport, peer, timer, deadline;
  let closed = false,
    opened = false,
    connected = false,
    delayed = false;
  let lastSeen = Date.now(),
    lastSent = 0,
    lastHeartbeat = 0;
  let sent = 0,
    received = 0,
    offset = 0,
    buffer = [];
  const queue = [];
  const candidates = new Map();

  function stop(reason) {
    if (closed) return;
    closed = true;
    clearTimeout(deadline);
    clearInterval(timer);
    if (connected) {
      // Даём каналу отправить уведомление перед закрытием.
      transmit(peer, { kind: 'bye' }).finally(() => setTimeout(() => transport.close(), 250));
    } else transport?.close();
    if (reason) handlers.error(reason);
  }
  async function transmit(target, frame) {
    try {
      const sealed = await (await target.box).seal(frame);
      if (!closed || frame.kind === 'bye')
        transport.send(target.to, (host ? '' : me.code) + sealed);
    } catch {
      stop('Не удалось отправить данные. Создайте новую комнату.');
    }
  }
  function send(data) {
    if (!connected || closed) return;
    const bytes = encoder.encode(JSON.stringify(data));
    if (bytes.length > MAX_BYTES || queue.length >= 64)
      return stop('Слишком много данных для передачи.');
    queue.push(bytes);
    if (queue.length === 1) pump();
  }
  function pump() {
    if (!queue.length || closed) return;
    const bytes = queue[0];
    lastSent = Date.now();
    transmit(peer, {
      kind: 'part',
      id: sent + 1,
      last: offset + CHUNK >= bytes.length,
      body: pack(bytes.subarray(offset, offset + CHUNK)),
    });
  }
  function acceptPart(msg) {
    if (msg.id === received) return transmit(peer, { kind: 'ack', id: received });
    if (msg.id !== received + 1 || typeof msg.last !== 'boolean' || typeof msg.body !== 'string')
      return;
    const bytes = unpack(msg.body);
    if (
      bytes.length > CHUNK ||
      (!msg.last && bytes.length !== CHUNK) ||
      buffer.length * CHUNK + bytes.length > MAX_BYTES
    )
      throw Error('Bad part');
    buffer.push(bytes);
    transmit(peer, { kind: 'ack', id: ++received });
    if (!msg.last) return;
    const data = new Uint8Array((buffer.length - 1) * CHUNK + bytes.length);
    buffer.forEach((part, index) => data.set(part, index * CHUNK));
    buffer = [];
    handlers.message(JSON.parse(decoder.decode(data)));
  }
  function greet() {
    if (!host && !connected) transmit(peer, { kind: 'hello' });
  }
  function ready() {
    if (closed) return;
    if (!opened) {
      opened = true;
      if (host) {
        clearTimeout(deadline);
        handlers.invite(me.code);
      }
    }
    greet();
  }
  async function receive(wire) {
    if (closed || typeof wire !== 'string' || wire.length > 32000) return;
    const key = host ? wire.slice(0, 87) : 'host';
    let sender = host ? candidates.get(key) : peer;
    if (!sender) {
      if (!host || !validCode(key) || candidates.size >= 12) return;
      sender = { to: key, box: me.channel(key, true), created: Date.now() };
      candidates.set(key, sender);
    }
    let frame;
    try {
      frame = await (await sender.box).open(host ? wire.slice(87) : wire);
    } catch {
      if (sender !== peer) candidates.delete(key);
      return;
    }
    if (!frame || closed) return;
    if (host && frame.kind === 'hello') {
      if (peer && peer !== sender) return transmit(sender, { kind: 'full' });
      peer = sender;
      transmit(peer, { kind: 'welcome' });
    }
    if (sender !== peer) return;
    if (!connected) {
      if (!host && frame.kind === 'full') return stop('В комнате уже два игрока.');
      if (frame.kind !== (host ? 'hello' : 'welcome')) return;
      connected = true;
      clearTimeout(deadline);
      handlers.connected();
    }
    lastSeen = Date.now();
    if (delayed) {
      delayed = false;
      handlers.delay(false);
    }
    try {
      if (frame.kind === 'bye') return stop('Соперник вышел из комнаты.');
      if (frame.kind === 'part') acceptPart(frame);
      if (frame.kind === 'ack' && queue.length && frame.id === sent + 1) {
        sent++;
        offset += CHUNK;
        if (offset >= queue[0].length) {
          queue.shift();
          offset = 0;
        }
        pump();
      }
    } catch {
      stop('Не удалось прочитать данные партии. Обновите игру на обоих устройствах.');
    }
  }
  async function start() {
    if (closed) return;
    if (!host && !validCode(code))
      return stop('Ссылка повреждена. Попросите друга прислать новую.');
    if (!globalThis.crypto?.subtle)
      return stop('Откройте игру по HTTPS для подключения к комнате.');
    deadline = setTimeout(
      () =>
        stop(
          host
            ? 'Не удалось подключиться к сети игры.'
            : 'Комната не отвечает. Проверьте ссылку и попросите друга оставить вкладку открытой.',
        ),
      20000,
    );
    me = await identity();
    const topic = await roomTopic(code || me.code);
    if (!host) peer = { to: 'host', box: await me.channel(code, false) };
    if (closed) return;
    transport = route(topic, host ? null : me.code, ready, receive);
    const started = Date.now();
    timer = setInterval(() => {
      const now = Date.now();
      // Даже если локальный брокер ответил, у друга он может быть заблокирован.
      if (connected ? now - lastSeen > 8000 : now - started >= 3000)
        transport.enableFallback?.();
      for (const [key, c] of candidates)
        if (c !== peer && now - c.created > 15000) candidates.delete(key);
      if (!opened) return;
      if (!connected) return greet();
      if (now - lastSeen > 75000)
        return stop('Связь с соперником потеряна. Создайте новую комнату.');
      if (!delayed && now - lastSeen > 12000) {
        delayed = true;
        handlers.delay(true);
      }
      if (queue.length && now - lastSent > 1100) pump();
      else if (now - lastHeartbeat > 3500) {
        lastHeartbeat = now;
        transmit(peer, { kind: 'ping' });
      }
    }, 1000);
  }
  Promise.resolve()
    .then(start)
    .catch(() => stop('Не удалось открыть комнату. Проверьте подключение и ссылку.'));
  return { send, close: () => stop() };
}
