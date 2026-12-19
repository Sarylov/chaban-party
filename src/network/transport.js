// All paths carry the same sealed packets. Only the two browsers hold the pair key.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const curve = { name: 'ECDH', namedCurve: 'P-256' };
export const pack = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
export const unpack = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
export const validCode = (code) => typeof code === 'string' && /^[a-zA-Z0-9_-]{87}$/.test(code);
export async function identity() {
  const pair = await crypto.subtle.generateKey(curve, false, ['deriveKey']);
  const code = pack(await crypto.subtle.exportKey('raw', pair.publicKey));
  async function channel(other, host) {
    if (!validCode(other)) throw Error('Invalid public key');
    const publicKey = await crypto.subtle.importKey('raw', unpack(other), curve, false, []);
    const key = await crypto.subtle.deriveKey(
      { name: 'ECDH', public: publicKey },
      pair.privateKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    let sent = 0,
      received = 0;
    const params = (iv, outbound) => ({
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(host === outbound ? 'cp1-table' : 'cp1-player'),
    });
    return {
      async seal(data) {
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const plain = encoder.encode(JSON.stringify([++sent, data]));
        const encrypted = await crypto.subtle.encrypt(params(iv, true), key, plain);
        return pack(iv) + pack(encrypted);
      },
      async open(text) {
        const iv = unpack(text.slice(0, 16));
        const plain = await crypto.subtle.decrypt(params(iv, false), key, unpack(text.slice(16)));
        const [seq, data] = JSON.parse(decoder.decode(plain));
        if (!Number.isSafeInteger(seq) || seq <= received) return null;
        received = seq;
        return data;
      },
    };
  }
  return { code, channel };
}
export async function roomTopic(code) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode('chaban-party-v1/' + code));
  return 'cp1-' + pack(digest).slice(0, 32);
}

// Keep the invitation key out of relay topics. Use clean sessions and no retained messages.
const brokers = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
// Публичный тестовый брокер shiftr.io. Общедоступные параметры из https://www.shiftr.io/try
const fallback = 'wss://public.cloud.shiftr.io:443/';
export function paths(topic, guest, opened, receive) {
  let closed = false;
  let fallbackStarted = false;
  const relays = new Map(),
    connections = new Map(),
    cleanup = [];
  const prefix = 'chabanparty/v1/' + topic + '/';
  function mqtt(Paho, url) {
    if (closed) return;
    const backup = url === fallback;
    // shiftr разрывает подписку с полным адресом гостя. Сам пакет не меняется.
    const address = (id) => prefix + (backup ? id.slice(0, 32) : id);
    const inbox = address(guest || 'host');
    // Ведущий слушает порт 443, но не дублирует на него партию без запроса гостя.
    let listenOnly = backup && !guest;
    const client = new Paho.Client(url, 'cp' + pack(crypto.getRandomValues(new Uint8Array(14))));
    let retry,
      retryDelay = 1500;
    const lost = () => {
      relays.delete(client);
      if (closed || retry) return;
      retry = setTimeout(() => {
        retry = null;
        connect();
      }, retryDelay);
      retryDelay = Math.min(15000, retryDelay * 2);
    };
    const connect = () => {
      if (closed) return;
      try {
        client.connect({
          timeout: 7,
          keepAliveInterval: 10,
          cleanSession: true,
          mqttVersion: 4,
          useSSL: true,
          ...(backup && { userName: 'public', password: 'public' }),
          onFailure: lost,
          onSuccess() {
            if (closed) return client.disconnect();
            client.subscribe(inbox, {
              qos: 0,
              timeout: 6,
              onFailure: () => {
                if (client.isConnected()) client.disconnect();
              },
              onSuccess() {
                if (!closed) {
                  retryDelay = 1500;
                  if (!listenOnly) relays.set(client, address);
                  opened();
                }
              },
            });
          },
        });
      } catch {
        lost();
      }
    };
    client.onConnectionLost = lost;
    client.onMessageArrived = (m) => {
      if (!closed && !m.retained && m.destinationName === inbox && m.payloadBytes.length < 32000) {
        try {
          if (listenOnly) {
            listenOnly = false;
            relays.set(client, address);
          }
          receive(m.payloadString);
        } catch {}
      }
    };
    cleanup.push(() => {
      clearTimeout(retry);
      if (client.isConnected()) client.disconnect();
    });
    connect();
  }
  function direct(Peer) {
    if (closed) return;
    const peer = guest ? new Peer() : new Peer(topic);
    let link;
    const attach = (c) => {
      if (closed || (!guest && connections.size >= 8)) return c.close();
      let key = guest ? 'host' : null;
      c.on('open', () => {
        if (guest) {
          connections.set('host', c);
          opened();
        }
      });
      c.on('data', (wire) => {
        if (closed || typeof wire !== 'string' || wire.length > 32000) return;
        if (!guest) {
          const from = wire.slice(0, 87);
          if (!validCode(from) || (key && key !== from)) return;
          key = from;
          connections.set(key, c);
        }
        receive(wire);
      });
      const drop = () => {
        if (connections.get(key) === c) connections.delete(key);
        if (link === c) link = null;
      };
      c.on('error', drop);
      c.on('close', drop);
    };
    function dial() {
      if (guest && !closed && !peer.destroyed && !peer.disconnected && !link) {
        link = peer.connect(topic, { serialization: 'json', reliable: true });
        if (link) attach(link);
      }
    }
    peer.on('open', () => (guest ? dial() : opened()));
    peer.on('connection', (c) => (guest ? c.close() : attach(c)));
    peer.on('error', () => {
      if (link && !link.open) {
        link.close();
        link = null;
      }
    });
    const interval = setInterval(() => {
      if (closed || peer.destroyed) return;
      if (peer.disconnected) peer.reconnect();
      else if (!relays.size) dial();
    }, 10000);
    cleanup.push(() => {
      clearInterval(interval);
      peer.destroy();
    });
  }
  const mqttModule = import('paho-mqtt');
  mqttModule
    .then(({ default: Paho }) => brokers.forEach((url) => mqtt(Paho, url)))
    .catch(() => {});
  import('peerjs').then(({ Peer }) => direct(Peer)).catch(() => {});
  return {
    enableFallback() {
      if (closed || fallbackStarted) return;
      fallbackStarted = true;
      mqttModule.then(({ default: Paho }) => mqtt(Paho, fallback)).catch(() => {});
    },
    send(to, wire) {
      if (closed) return;
      const c = connections.get(to);
      if (c?.open)
        try {
          c.send(wire);
        } catch {}
      for (const [relay, address] of relays)
        try {
          relay.send(address(to), wire, 0, false);
        } catch {}
    },
    close() {
      closed = true;
      for (const stop of cleanup)
        try {
          stop();
        } catch {}
      connections.clear();
      relays.clear();
    },
  };
}
