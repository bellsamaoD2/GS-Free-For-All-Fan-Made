import { Howl } from 'howler';

class GSSoundManager {
  private bgm: Howl | null = null;
  private currentTrack: string = '';
  private activeVoice: Howl | null = null;

  public bgmVolume = 0.4;
  public voiceVolume = 0.85;
  public muted = false;

  // Phát nhạc nền (đặt file lobby.mp3, battle.mp3, boss.mp3 vào public/offline-audio/bgm/)
  playBGM(track: 'lobby' | 'battle' | 'boss') {
    if (this.currentTrack === track && this.bgm) return;
    if (this.bgm) {
      this.bgm.fade(this.bgm.volume(), 0, 300);
      setTimeout(() => this.bgm?.stop(), 300);
    }
    this.currentTrack = track;
    this.bgm = new Howl({
      src: [`/offline-audio/bgm/${track}.mp3`, `/offline-audio/bgm/${track}.ogg`],
      loop: true,
      volume: this.muted ? 0 : this.bgmVolume,
      onloaderror: () => { /* Bỏ qua êm ái nếu chưa chép file nhạc vào */ }
    });
    this.bgm.play();
  }

  // Phát giọng nói nhân vật (tự ngắt câu cũ để không bị rè/chồng tiếng giống game thật)
  playVoice(voiceUrl?: string) {
    if (this.muted || !voiceUrl) return;
    if (this.activeVoice) {
      this.activeVoice.stop();
    }
    this.activeVoice = new Howl({
      src: [voiceUrl],
      volume: this.voiceVolume,
      onloaderror: () => {}
    });
    this.activeVoice.play();
  }

  setVolumes(bgm: number, voice: number, muted: boolean) {
    this.bgmVolume = bgm;
    this.voiceVolume = voice;
    this.muted = muted;
    if (this.bgm) this.bgm.volume(muted ? 0 : bgm);
  }
}

export const soundManager = new GSSoundManager();
