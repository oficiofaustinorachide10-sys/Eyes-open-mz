import React, { useEffect, useState } from 'react';
import {
  Bot,
  Calendar,
  Cpu,
  Eye,
  Flag,
  Globe,
  Heart,
  History,
  Lightbulb,
  LightbulbOff,
  LogOut,
  Music,
  Palette,
  Pause,
  Pencil,
  Play,
  RotateCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AI_LEVELS,
  BOARD_THEMES,
  BoardThemeId,
  COUNTRY_FLAGS,
  CountryFlagId,
  DailyAIDuel,
  GENDER_OPTIONS,
  GameRoom,
  MatchHistoryRecord,
  ONLINE_AI_OPPONENTS,
  OnlineAIOpponentSpec,
  PIECE_COLORS,
  PlayerGender,
  PlayerProfile,
} from '../types/game';
import { useAudio } from '../audio/AudioContext';
import { soundEngine } from '../audio/soundEngine';
import { useGamePreferences } from './GamePreferencesContext';
import { CountryFlagIcon } from './CountryFlagIcon';
import {
  clearMatchHistory,
  deleteMatchRecord,
  formatMatchDate,
  formatMatchDuration,
  loadMatchHistory,
} from '../engines/matchHistory';
import { createCustomAIDuel, createInstantAIDuel, getDailyAIDuels } from '../engines/onlineAiArena';

export type DrawerCategoryId =
  | 'game'
  | 'appearance'
  | 'music'
  | 'voice'
  | 'ai'
  | 'history'
  | 'profile';

const CATEGORIES: { id: DrawerCategoryId; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'game', label: 'Jogo', Icon: Settings },
  { id: 'appearance', label: 'Aparência', Icon: Palette },
  { id: 'music', label: 'Música', Icon: Music },
  { id: 'voice', label: 'Voz & Som', Icon: Volume2 },
  { id: 'ai', label: 'IA', Icon: Cpu },
  { id: 'history', label: 'Histórico', Icon: History },
  { id: 'profile', label: 'Perfil', Icon: User },
];

interface SalonDrawersProps {
  open: boolean;
  initialCategory: DrawerCategoryId;
  onClose: () => void;
  onOpenMusicPlayer: () => void;

  // Player & Auth
  profile: PlayerProfile | null;
  activeName: string;
  activeGender: PlayerGender;
  selectedTheme: BoardThemeId;
  selectedFlag: CountryFlagId;
  onThemeChange: (themeId: BoardThemeId) => void;
  onFlagChange: (flagId: CountryFlagId) => void;
  onSaveProfile?: (name: string, gender: PlayerGender) => Promise<void> | void;
  onRequireGoogleLogin: () => void;
  onSignOut?: () => void;

  // Piece colors (optional override when inside Damas)
  pieceColors?: [string, string];
  onPickPieceColor?: (slot: 0 | 1, hex: string) => void;

  // Game actions
  onStartDamasAI?: (levelIdx: number) => void;
  onStartAiDuel?: (duel: DailyAIDuel) => void;
  onStartOnlineAI?: (opp: OnlineAIOpponentSpec) => void;
  onOpenSPlusModal?: () => void;
  onLockLandscape?: () => void;

  // In-match controls (when drawer opened during active match)
  inMatch?: boolean;
  canOfferDrawOrResign?: boolean;
  gameOver?: boolean;
  onToggleLamp?: () => void;
  onOfferDraw?: () => void;
  onResign?: () => void;
  onRestartMatch?: () => void;

  // History replay callback
  onOpenReplay: (record: MatchHistoryRecord) => void;

  // Community & online rooms (for profile/ranking tab)
  leaderboard?: PlayerProfile[];
  followingUids?: string[];
  liveRooms?: GameRoom[];
  onSelectPlayer?: (p: PlayerProfile) => void;
  onWatchRoom?: (room: GameRoom) => void;
}

export const SalonDrawers: React.FC<SalonDrawersProps> = ({
  open,
  initialCategory,
  onClose,
  onOpenMusicPlayer,
  profile,
  activeName,
  activeGender,
  selectedTheme,
  selectedFlag,
  onThemeChange,
  onFlagChange,
  onSaveProfile,
  onRequireGoogleLogin,
  onSignOut,
  pieceColors,
  onPickPieceColor,
  onStartDamasAI,
  onStartAiDuel,
  onStartOnlineAI,
  onOpenSPlusModal,
  onLockLandscape,
  inMatch = false,
  canOfferDrawOrResign = false,
  gameOver = false,
  onToggleLamp,
  onOfferDraw,
  onResign,
  onRestartMatch,
  onOpenReplay,
  leaderboard = [],
  followingUids = [],
  liveRooms = [],
  onSelectPlayer,
  onWatchRoom,
}) => {
  const [category, setCategory] = useState<DrawerCategoryId>(initialCategory);
  const { prefs, updatePrefs } = useGamePreferences();
  const audio = useAudio();

  const [historyList, setHistoryList] = useState<MatchHistoryRecord[]>([]);
  const [dailyDuels] = useState<DailyAIDuel[]>(() => getDailyAIDuels());
  const [ai1Idx, setAi1Idx] = useState<number>(5);
  const [ai2Idx, setAi2Idx] = useState<number>(7);

  // Profile tab states
  const [editingProfile, setEditingProfile] = useState(false);
  const [editName, setEditName] = useState(activeName);
  const [editGender, setEditGender] = useState<PlayerGender>(activeGender);
  const [savingEdit, setSavingEdit] = useState(false);
  const [boardTab, setBoardTab] = useState<'top' | 'following'>('top');
  const [playerSearch, setPlayerSearch] = useState('');

  useEffect(() => {
    if (open) {
      setCategory(initialCategory);
      setHistoryList(loadMatchHistory());
      setEditName(activeName);
      setEditGender(activeGender);
      setEditingProfile(false);
    }
  }, [open, initialCategory, activeName, activeGender]);

  useEffect(() => {
    if (open && category === 'history') {
      setHistoryList(loadMatchHistory());
    }
  }, [open, category]);

  if (!open) return null;

  const unlockedLevel = profile?.lvl ?? 7;
  const playerClass = Math.floor((profile?.wins || 0) / 10);
  const activeFlag = COUNTRY_FLAGS.find((f) => f.id === selectedFlag) || COUNTRY_FLAGS[0];
  const activeGenderLabel =
    GENDER_OPTIONS.find((g) => g.value === activeGender)?.label || 'Não especificado';

  const searchLower = playerSearch.trim().toLowerCase();
  const filteredLeaderboard = leaderboard.filter((row) => {
    if (boardTab === 'following' && !followingUids.includes(row.uid)) return false;
    if (searchLower && !row.displayName.toLowerCase().includes(searchLower)) return false;
    return true;
  });

  const renderToggleRow = (
    title: string,
    subtitle: string,
    checked: boolean,
    onToggle: (next: boolean) => void
  ) => (
    <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs font-bold text-white">{title}</div>
        <div className="text-[11px] text-[#a9c4b6]">{subtitle}</div>
      </div>
      <button
        type="button"
        onClick={() => onToggle(!checked)}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 border ${
          checked
            ? 'bg-[#d9b04c] text-[#231604] border-[#fae8b0]'
            : 'bg-[#092218] text-[#a9c4b6] border-[#d9b04c]/30'
        }`}
      >
        {checked ? 'Ativo' : 'Desligado'}
      </button>
    </div>
  );

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveProfile || editName.trim().length < 2) return;
    setSavingEdit(true);
    try {
      await onSaveProfile(editName.trim(), editGender);
      setEditingProfile(false);
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full bg-[#061811] border-l border-[#d9b04c]/45 flex flex-col shadow-2xl"
      >
        {/* Top Drawer Header */}
        <div className="px-5 pt-4 pb-3 border-b border-[#d9b04c]/25 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="brand">GAVETAS DO SALÃO</div>
              <h3 className="text-xl font-bold m-0">
                {category === 'game' && 'Configurações do jogo'}
                {category === 'appearance' && 'Aparência e iluminação'}
                {category === 'music' && 'Música e ambiente'}
                {category === 'voice' && 'Voz e efeitos sonoros'}
                {category === 'ai' && 'Inteligência artificial'}
                {category === 'history' && 'Histórico de partidas'}
                {category === 'profile' && 'Perfil do utilizador'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 7-Category Selector Strip */}
          <div className="grid grid-cols-7 gap-1">
            {CATEGORIES.map(({ id, label, Icon }) => {
              const active = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  className={`py-1.5 px-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                    active
                      ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                      : 'bg-[#04140e] border-[#d9b04c]/20 text-[#a9c4b6] hover:border-[#d9b04c]/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="truncate max-w-full">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. CONFIGURAÇÕES DO JOGO */}
          {category === 'game' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Dicas visuais no tabuleiro',
                'Mostra casas válidas de destino durante a tua jogada.',
                prefs.showMoveHints,
                (next) => updatePrefs({ showMoveHints: next })
              )}

              {renderToggleRow(
                'Explicações táticas da IA',
                'Apresenta o motivo estratégico de cada lance calculado pela IA.',
                prefs.showAiExplanations,
                (next) => updatePrefs({ showAiExplanations: next })
              )}

              {renderToggleRow(
                'Mão 3D animada na mesa',
                'Exibe a mão articulada ao mover peças, capturar ou lançar o dado.',
                prefs.showAnimatedHand,
                (next) => updatePrefs({ showAnimatedHand: next })
              )}

              {onLockLandscape && (
                <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-white">Orientação horizontal</div>
                    <div className="text-[11px] text-[#a9c4b6]">
                      Adapta o ecrã ao formato horizontal em dispositivos compatíveis.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onLockLandscape}
                    className="ghost py-2 px-3 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-[#f7df94]" /> Horizontal
                  </button>
                </div>
              )}

              {inMatch && (
                <div className="pt-2 border-t border-[#d9b04c]/25 space-y-2.5">
                  <div className="text-xs font-bold text-[#f7df94]">Ações da partida atual</div>
                  {onToggleLamp && (
                    <button
                      type="button"
                      onClick={onToggleLamp}
                      className={prefs.lampOn ? 'gold w-full py-2.5 text-xs' : 'dk w-full py-2.5 text-xs'}
                    >
                      {prefs.lampOn
                        ? 'Apagar Lâmpada (Iluminação Normal)'
                        : 'Acender Lâmpada (Textura Realista)'}
                    </button>
                  )}
                  {canOfferDrawOrResign && onOfferDraw && (
                    <button
                      type="button"
                      disabled={gameOver}
                      onClick={() => {
                        onClose();
                        onOfferDraw();
                      }}
                      className="gold w-full py-2.5 text-xs"
                    >
                      Propor Empate
                    </button>
                  )}
                  {canOfferDrawOrResign && onResign && (
                    <button
                      type="button"
                      disabled={gameOver}
                      onClick={() => {
                        onClose();
                        onResign();
                      }}
                      className="dk w-full py-2.5 text-xs"
                    >
                      Desistir da Partida
                    </button>
                  )}
                  {onRestartMatch && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onRestartMatch();
                      }}
                      className="ghost w-full py-2.5 text-xs"
                    >
                      Reiniciar Partida
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. APARÊNCIA E ILUMINAÇÃO */}
          {category === 'appearance' && (
            <div className="space-y-5">
              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {prefs.lampOn ? (
                    <Lightbulb className="w-5 h-5 text-[#f7df94] shrink-0" />
                  ) : (
                    <LightbulbOff className="w-5 h-5 text-[#a9c4b6] shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-bold text-white">Interruptor da Lâmpada</div>
                    <div className="text-[11px] text-[#a9c4b6]">
                      {prefs.lampOn
                        ? 'Lâmpada acesa com madeira realista e sombras nítidas.'
                        : 'Modo normal com iluminação suave e leitura limpa.'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (onToggleLamp) {
                      onToggleLamp();
                    } else {
                      const next = !prefs.lampOn;
                      updatePrefs({ lampOn: next });
                      soundEngine.play(next ? 'switch_on' : 'switch_off');
                    }
                  }}
                  className={prefs.lampOn ? 'gold py-2 px-3 text-xs whitespace-nowrap' : 'dk py-2 px-3 text-xs whitespace-nowrap'}
                >
                  {prefs.lampOn ? 'Apagar' : 'Acender'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#a9c4b6]">Material do Tabuleiro</div>
                <div className="grid gap-2">
                  {BOARD_THEMES.map((theme) => {
                    const active = selectedTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => onThemeChange(theme.id)}
                        className={`px-3 py-2.5 rounded-xl border flex items-center gap-3 text-left ${
                          active
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7]'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-sm border border-[#d9b04c]/60 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${theme.lightSquare[0]} 50%, ${theme.darkSquare[0]} 50%)`,
                          }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{theme.name}</div>
                          <div className="text-[11px] text-[#a9c4b6] truncate">{theme.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {pieceColors && onPickPieceColor && (
                <div className="space-y-3 border-t border-[#d9b04c]/25 pt-3">
                  <div className="text-xs font-semibold text-[#a9c4b6]">Cores das Peças</div>
                  {[
                    { label: 'As tuas peças', slot: 0 as const },
                    { label: 'Adversário', slot: 1 as const },
                  ].map((row) => (
                    <div key={row.slot} className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#f3ebd7]">{row.label}</div>
                      <div className="flex flex-wrap gap-2">
                        {PIECE_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            title={c.label}
                            onClick={() => onPickPieceColor(row.slot, c.hex)}
                            style={{ backgroundColor: c.hex }}
                            className={`w-7 h-7 rounded-full border-2 ${
                              pieceColors[row.slot] === c.hex
                                ? 'border-[#f7df94] scale-110'
                                : 'border-white/35'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2 border-t border-[#d9b04c]/25 pt-3">
                <div className="text-xs font-semibold text-[#a9c4b6]">Bandeiras</div>
                <div className="grid grid-cols-2 gap-2">
                  {COUNTRY_FLAGS.map((flag) => {
                    const active = selectedFlag === flag.id;
                    return (
                      <button
                        key={flag.id}
                        type="button"
                        onClick={() => onFlagChange(flag.id)}
                        className={`px-3 py-2 rounded-xl border flex items-center gap-2.5 ${
                          active
                            ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                            : 'bg-[#04140e] border-[#d9b04c]/25 text-[#f3ebd7]'
                        }`}
                      >
                        <CountryFlagIcon country={flag.id} className="w-7 h-4.5 rounded-sm shrink-0" />
                        <span className="text-xs font-bold truncate">{flag.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 3. MÚSICA E AMBIENTE */}
          {category === 'music' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#04140e] border border-[#d9b04c]/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#d9b04c]">
                      {audio.activeTrack.genre} · {audio.useYoutube ? 'YouTube' : 'Offline'}
                    </div>
                    <div className="text-sm font-bold text-white truncate">
                      {audio.customTitle || audio.activeTrack.title}
                    </div>
                    <div className="text-xs text-[#a9c4b6] truncate">
                      {audio.activeTrack.artist}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      audio.updateSettings({ musicMuted: !audio.settings.musicMuted })
                    }
                    className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full shrink-0"
                    title={audio.settings.musicMuted ? 'Ativar som' : 'Silenciar'}
                  >
                    {audio.settings.musicMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-300" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#f7df94]" />
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={audio.prevTrack}
                    className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
                    title="Anterior"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={audio.togglePlay}
                    className="gold py-2 px-5 text-xs flex items-center gap-1.5"
                  >
                    {audio.isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" /> Pausar
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" /> Reproduzir
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={audio.nextTrack}
                    className="ghost w-9 h-9 p-0 flex items-center justify-center rounded-full"
                    title="Próxima"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMusicPlayer();
                }}
                className="gold w-full py-3 px-4 text-xs flex items-center justify-center gap-2"
              >
                <Music className="w-4 h-4" /> Abrir Catálogo Completo (8 Estilos &amp; YouTube)
              </button>
            </div>
          )}

          {/* 4. VOZ E EFEITOS SONOROS */}
          {category === 'voice' && (
            <div className="space-y-3">
              {renderToggleRow(
                'Voz (Narração do jogo)',
                'Anuncia turnos importantes, coroa de dama e fim de partida em voz.',
                audio.settings.voiceEnabled,
                (next) => audio.updateSettings({ voiceEnabled: next })
              )}

              {renderToggleRow(
                'Música de fundo',
                'Ativa ou desativa a reprodução musical no salão.',
                audio.settings.musicEnabled,
                (next) => audio.updateSettings({ musicEnabled: next })
              )}

              {renderToggleRow(
                'Efeitos sonoros',
                'Sons do interruptor da lâmpada, lançamento do dado e resultados.',
                audio.settings.sfxEnabled,
                (next) => audio.updateSettings({ sfxEnabled: next })
              )}

              {renderToggleRow(
                'Sons das peças',
                'Som de seleção, deslizamento suave ao arrastar, captura e promoção.',
                audio.settings.pieceSoundsEnabled,
                (next) => audio.updateSettings({ pieceSoundsEnabled: next })
              )}

              <div className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Volume dos efeitos</span>
                  <span className="text-[#f7df94] font-mono tabular-nums">
                    {audio.settings.sfxVolume}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={audio.settings.sfxVolume}
                  onChange={(e) => audio.updateSettings({ sfxVolume: Number(e.target.value) })}
                  className="w-full accent-[#d9b04c] cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!audio.settings.voiceEnabled) {
                    audio.updateSettings({ voiceEnabled: true });
                  }
                  soundEngine.speak('Olá! A voz do salão está pronta.');
                }}
                className="ghost w-full py-2.5 px-4 text-xs"
              >
                Testar Voz Agora
              </button>
            </div>
          )}

          {/* 5. INTELIGÊNCIA ARTIFICIAL (8 Níveis + IA VS IA + Online IAs) */}
          {category === 'ai' && (
            <div className="space-y-5">
              {/* Custom IA VS IA */}
              {onStartAiDuel && (
                <div className="p-4 rounded-2xl bg-[#04140e] border border-[#d9b04c]/40 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                      <Swords className="w-4 h-4" /> Modo IA vs IA (Personalizado)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updatePrefs({
                          aiDuelSpeed: prefs.aiDuelSpeed === 'fast' ? 'normal' : 'fast',
                        })
                      }
                      className="ghost py-1 px-2.5 text-[11px] whitespace-nowrap"
                    >
                      Ritmo: {prefs.aiDuelSpeed === 'fast' ? 'Rápido' : 'Normal'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[11px] text-[#a9c4b6]">IA 1 (Douradas)</label>
                      <select
                        value={ai1Idx}
                        onChange={(e) => setAi1Idx(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#071e15] border border-[#d9b04c]/35 text-xs text-white outline-none"
                      >
                        {AI_LEVELS.slice(0, 8).map((lv, idx) => (
                          <option key={lv.name} value={idx}>
                            {idx + 1}. {lv.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] text-[#a9c4b6]">IA 2 (Verdes)</label>
                      <select
                        value={ai2Idx}
                        onChange={(e) => setAi2Idx(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#071e15] border border-[#d9b04c]/35 text-xs text-white outline-none"
                      >
                        {AI_LEVELS.slice(0, 8).map((lv, idx) => (
                          <option key={lv.name} value={idx}>
                            {idx + 1}. {lv.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartAiDuel(createCustomAIDuel(ai1Idx, ai2Idx));
                    }}
                    className="gold w-full py-2.5 px-4 text-xs flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" /> Iniciar Partida IA vs IA
                  </button>
                </div>
              )}

              {/* 8 Progressive Levels */}
              {onStartDamasAI && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#f7df94]">
                      8 Níveis Progressivos (Damas)
                    </span>
                    {onOpenSPlusModal && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSPlusModal();
                        }}
                        className="dk py-1 px-2.5 text-[11px]"
                      >
                        Coroa S+
                      </button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {AI_LEVELS.slice(0, 8).map((lv, idx) => {
                      const locked = profile ? idx > unlockedLevel : false;
                      return (
                        <div
                          key={lv.name}
                          className={`p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between gap-3 ${
                            locked ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-[#d9b04c]">
                              Nível {idx + 1} · {lv.ranked ? 'Ranking' : 'Treino'}
                            </div>
                            <div className="text-xs font-bold text-white">{lv.name}</div>
                            <div className="text-[11px] text-[#a9c4b6]">{lv.description}</div>
                          </div>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => {
                              onClose();
                              onStartDamasAI(idx);
                            }}
                            className={
                              locked
                                ? 'dk py-1.5 px-3 text-xs shrink-0'
                                : 'gold py-1.5 px-3 text-xs shrink-0'
                            }
                          >
                            {locked ? 'Bloq.' : 'Jogar'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Daily AI battles */}
              {onStartAiDuel && (
                <div className="space-y-2 border-t border-[#d9b04c]/25 pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Duelos Diários de IAs
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartAiDuel(createInstantAIDuel());
                      }}
                      className="ghost py-1 px-2.5 text-[11px] flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3 text-[#f7df94]" /> Aleatório
                    </button>
                  </div>
                  {dailyDuels.slice(0, 3).map((duel) => (
                    <div
                      key={duel.duelId}
                      className="p-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {duel.ai1Name} vs {duel.ai2Name}
                        </div>
                        <div className="text-[11px] text-[#a9c4b6] truncate">{duel.title}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onStartAiDuel(duel);
                        }}
                        className="ghost py-1.5 px-2.5 text-xs shrink-0"
                      >
                        Assistir
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Online AI Opponents */}
              {onStartOnlineAI && (
                <div className="space-y-2 border-t border-[#d9b04c]/25 pt-3">
                  <div className="text-xs font-bold text-[#f7df94] flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5" /> Adversários Táticos Online
                  </div>
                  {ONLINE_AI_OPPONENTS.map((opp) => (
                    <div
                      key={opp.id}
                      className="p-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{opp.name}</div>
                        <div className="text-[11px] text-[#a9c4b6] truncate">{opp.title}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onStartOnlineAI(opp);
                        }}
                        className="gold py-1.5 px-3 text-xs shrink-0"
                      >
                        Desafiar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. HISTÓRICO DE PARTIDAS */}
          {category === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[#a9c4b6]">
                  {historyList.length === 0
                    ? 'Ainda não há partidas concluídas.'
                    : `${historyList.length} ${
                        historyList.length === 1 ? 'partida registada' : 'partidas registadas'
                      }`}
                </span>
                {historyList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHistoryList(clearMatchHistory())}
                    className="ghost py-1 px-2.5 text-[11px] text-rose-200 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Limpar Tudo
                  </button>
                )}
              </div>

              {historyList.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#04140e] border border-[#d9b04c]/25 text-center space-y-2">
                  <History className="w-7 h-7 text-[#d9b04c] mx-auto" />
                  <p className="text-xs text-[#a9c4b6] m-0 leading-relaxed">
                    Todas as partidas concluídas em Damas (incluindo IA vs IA) ou Ludo ficam aqui
                    guardadas para reveres lance a lance.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {historyList.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-[#d9b04c] uppercase">
                            {rec.gameType} · {formatMatchDate(rec.createdAt)} ·{' '}
                            {formatMatchDuration(rec.durationMs)}
                          </div>
                          <div className="text-xs font-bold text-white truncate">
                            {rec.player1Name} vs {rec.player2Name}
                          </div>
                          <div className="text-[11px] text-[#f7df94] mt-0.5">
                            Vencedor: {rec.winnerName} · {rec.totalMoves} jogadas
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setHistoryList(deleteMatchRecord(rec.id))}
                          title="Remover registo"
                          className="ghost w-7 h-7 p-0 flex items-center justify-center rounded-lg shrink-0 text-[#a9c4b6]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenReplay(rec)}
                        className="gold w-full py-1.5 px-3 text-xs flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" /> Rever Partida
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. PERFIL DO UTILIZADOR (+ Ranking & Salas) */}
          {category === 'profile' && (
            <div className="space-y-5">
              {/* Profile Card */}
              <div className="p-4 rounded-2xl bg-[#04140e] border border-[#d9b04c]/35 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {profile?.photoURL ? (
                      <img
                        src={profile.photoURL}
                        alt={activeName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full border-2 border-[#f7df94] object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full border-2 border-[#f7df94] bg-[#072116] flex items-center justify-center text-base font-bold text-[#f7df94] shrink-0">
                        {activeName[0]?.toUpperCase() || 'J'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CountryFlagIcon country={selectedFlag} className="w-6 h-4 rounded-sm" />
                        <span className="text-sm font-bold text-white truncate">{activeName}</span>
                      </div>
                      <div className="text-[11px] text-[#a9c4b6]">
                        {activeFlag.name} · {activeGenderLabel} · Classe {playerClass}
                      </div>
                    </div>
                  </div>

                  {onSaveProfile && (
                    <button
                      type="button"
                      onClick={() => setEditingProfile((v) => !v)}
                      className="ghost w-8 h-8 p-0 flex items-center justify-center rounded-lg shrink-0"
                      title="Editar nome e género"
                    >
                      <Pencil className="w-3.5 h-3.5 text-[#f7df94]" />
                    </button>
                  )}
                </div>

                {editingProfile && (
                  <form onSubmit={handleSaveEdit} className="space-y-2.5 pt-2 border-t border-[#d9b04c]/20">
                    <input
                      type="text"
                      maxLength={40}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#071e15] border border-[#d9b04c]/40 text-xs text-white outline-none"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      {GENDER_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setEditGender(opt.value)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold border ${
                            editGender === opt.value
                              ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                              : 'bg-[#071e15] border-[#d9b04c]/25 text-[#a9c4b6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingProfile(false)}
                        className="ghost py-1.5 px-3 text-xs"
                      >
                        Cancelar
                      </button>
                      <button type="submit" disabled={savingEdit} className="gold py-1.5 px-3 text-xs">
                        Guardar
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-3 gap-2 pt-1 text-center tabular-nums">
                  <div className="p-2 rounded-xl bg-[#071e15]">
                    <div className="text-sm font-bold text-[#f7df94]">{profile?.pts ?? 0}</div>
                    <div className="text-[10px] text-[#a9c4b6]">Pontos</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#071e15]">
                    <div className="text-sm font-bold text-[#f7df94]">{profile?.wins ?? 0}</div>
                    <div className="text-[10px] text-[#a9c4b6]">Vitórias</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#071e15]">
                    <div className="text-sm font-bold text-[#f7df94]">{profile?.streak ?? 0}</div>
                    <div className="text-[10px] text-[#a9c4b6]">Série</div>
                  </div>
                </div>

                {!profile ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequireGoogleLogin();
                    }}
                    className="gold w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
                  >
                    <Globe className="w-3.5 h-3.5" /> Continuar com Google
                  </button>
                ) : (
                  onSignOut && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSignOut();
                      }}
                      className="dk w-full py-2 px-4 text-xs flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Terminar Sessão
                    </button>
                  )
                )}
              </div>

              {/* Global Ranking & Rooms when online */}
              {profile && (
                <div className="space-y-3 border-t border-[#d9b04c]/25 pt-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#f7df94]">
                    <Trophy className="w-4 h-4" /> Ranking &amp; Comunidade
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBoardTab('top')}
                      className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold border ${
                        boardTab === 'top'
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                      }`}
                    >
                      Top ({leaderboard.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardTab('following')}
                      className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold border ${
                        boardTab === 'following'
                          ? 'bg-[#124530] border-[#f7df94] text-[#f7df94]'
                          : 'bg-[#04140e] border-[#d9b04c]/30 text-[#a9c4b6]'
                      }`}
                    >
                      A Seguir ({followingUids.length})
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#a9c4b6] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={playerSearch}
                      onChange={(e) => setPlayerSearch(e.target.value)}
                      placeholder="Pesquisar jogador…"
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#04140e] border border-[#d9b04c]/35 text-xs text-[#f3ebd7] outline-none focus:border-[#f7df94]"
                    />
                  </div>

                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {filteredLeaderboard.map((row) => {
                      const globalIdx = leaderboard.findIndex((p) => p.uid === row.uid);
                      const medal =
                        globalIdx === 0
                          ? '🥇'
                          : globalIdx === 1
                          ? '🥈'
                          : globalIdx === 2
                          ? '🥉'
                          : `#${globalIdx + 1}`;
                      return (
                        <button
                          key={row.uid}
                          type="button"
                          onClick={() => onSelectPlayer?.(row)}
                          className={`w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${
                            row.uid === profile.uid
                              ? 'bg-[#124530] border-[#f7df94]'
                              : 'bg-[#04140e] border-[#d9b04c]/25 hover:border-[#f7df94]/60'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 text-center text-xs font-bold text-[#f7df94] shrink-0">
                              {medal}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {row.displayName}
                                {row.sp ? ' 👑' : ''}
                              </div>
                              <div className="text-[10px] text-[#a9c4b6] flex items-center gap-2 tabular-nums">
                                <span className="inline-flex items-center gap-0.5">
                                  <Heart className="w-2.5 h-2.5 text-rose-400" /> {row.likesCount ?? 0}
                                </span>
                                <span className="inline-flex items-center gap-0.5">
                                  <Users className="w-2.5 h-2.5 text-[#d9b04c]" />{' '}
                                  {row.followersCount ?? 0}
                                </span>
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#f7df94] shrink-0 tabular-nums">
                            {row.pts} pts
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {liveRooms.length > 0 && onWatchRoom && (
                    <div className="space-y-2 pt-2 border-t border-[#d9b04c]/20">
                      <div className="text-xs font-bold text-[#f7df94]">Salas Ativas</div>
                      {liveRooms.map((r) => (
                        <div
                          key={r.roomId}
                          className="p-2.5 rounded-xl bg-[#04140e] border border-[#d9b04c]/25 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {r.gameType === 'damas' ? 'Damas' : 'Ludo'} · {r.playerNames[0]}
                            </div>
                            <div className="text-[10px] text-[#a9c4b6] font-mono">{r.roomId}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onWatchRoom(r);
                            }}
                            className="ghost py-1 px-2.5 text-xs shrink-0"
                          >
                            Assistir
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
