import { memo, useEffect, useState } from 'react';
import { Icon } from './cards/Card.jsx';

// Один проигрыватель на вкладку, в том числе пока меню закрыто.
let track;

export const MusicButton = memo(function MusicButton({ inMenu = false }) {
  const [playing, setPlaying] = useState(() => !!track && !track.paused);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    track ??= new Audio();
    track.loop = true;
    track.volume = 0.55;
    function sync() {
      setPlaying(!track.paused);
      setFailed(!!track.error);
    }
    sync();
    track.addEventListener('play', sync);
    track.addEventListener('pause', sync);
    track.addEventListener('error', sync);
    return () => {
      track.removeEventListener('play', sync);
      track.removeEventListener('pause', sync);
      track.removeEventListener('error', sync);
    };
  }, []);

  async function toggle() {
    if (!track.paused) return track.pause();
    setFailed(false);
    if (!track.src || track.error) track.src = 'music/the-nightingale.mp3';
    try {
      await track.play();
    } catch (error) {
      if (error.name !== 'AbortError') setFailed(true);
    }
  }

  return (
    <button
      className={inMenu ? 'musicSetting' : 'musicButton'}
      title={playing ? 'Приостановить · The Nightingale' : 'Включить · The Nightingale'}
      aria-label="Музыка"
      aria-pressed={playing}
      onClick={toggle}
    >
      <Icon id="music" />
      {inMenu && (
        <>
          Музыка <small>{playing ? 'Вкл' : 'Выкл'}</small>
        </>
      )}
      {failed && <span role="alert">Не удалось включить музыку. Попробуйте ещё раз.</span>}
    </button>
  );
});
