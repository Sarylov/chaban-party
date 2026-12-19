import { useState, useRef, useLayoutEffect } from 'react';

import { Icon } from './cards/Card.jsx';
import { party } from './cards/presentation.js';
import { MusicButton } from './MusicButton.jsx';
import { setSound, tone } from '../browser/sound.js';

export function Settings({ showRules, enterLobby }) {
  const [open, setOpen] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const toggle = useRef(null),
    menu = useRef(null);
  function close() {
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    if (!open) return;
    function outside(e) {
      if (!menu.current?.contains(e.target)) setOpen(false);
    }
    function key(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="settings" ref={menu}>
      <button
        id="settingsBtn"
        aria-controls="settingsMenu"
        aria-expanded={open}
        aria-label="Настройки"
        title="Настройки"
        ref={toggle}
        onClick={() => setOpen(!open)}
      >
        <Icon id="gear" />
      </button>
      <nav id="settingsMenu" aria-label="Настройки игры" hidden={!open}>
        <button
          id="rules"
          onClick={() => {
            close();
            showRules();
          }}
        >
          <Icon id="book" />
          Правила
        </button>
        <button
          id="sound"
          aria-pressed={audioEnabled}
          title={audioEnabled ? 'Выключить эффекты' : 'Включить эффекты'}
          onClick={() => {
            setSound(!audioEnabled);
            setAudioEnabled(!audioEnabled);
            tone(494);
          }}
        >
          <Icon id={audioEnabled ? 'audio' : 'mute'} />
          Эффекты <small>{audioEnabled ? 'Вкл' : 'Выкл'}</small>
        </button>
        {open && !party && <MusicButton inMenu />}
        <button
          id="exitMatch"
          onClick={() => {
            close();
            if (confirm('Завершить партию и вернуться к выбору колоды?')) enterLobby();
          }}
        >
          <Icon id="leaveGame" />
          Выход
        </button>
      </nav>
    </div>
  );
}
