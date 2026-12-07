import React, { useEffect, useState } from 'react';
import { Crown, Flame, Heart, Trophy, UserCheck, UserPlus, Users, X } from 'lucide-react';
import {
  getPlayerSocialStatus,
  toggleFollowPlayer,
  toggleProfileLike,
} from '../firebase/service';
import { GENDER_OPTIONS, PlayerProfile } from '../types/game';

interface PlayerProfileModalProps {
  targetPlayer: PlayerProfile;
  currentProfile: PlayerProfile | null;
  isFollowingInitial?: boolean;
  onSocialChange: (updatedTarget: PlayerProfile, nowFollowing: boolean) => void;
  onRequireGoogleLogin: () => void;
  onClose: () => void;
}

export function PlayerProfileModal({
  targetPlayer,
  currentProfile,
  isFollowingInitial = false,
  onSocialChange,
  onRequireGoogleLogin,
  onClose,
}: PlayerProfileModalProps) {
  const [player, setPlayer] = useState<PlayerProfile>(targetPlayer);
  const [liked, setLiked] = useState(false);
  const [following, setFollowing] = useState(isFollowingInitial);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [busyAction, setBusyAction] = useState<'like' | 'follow' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const isOwnProfile = Boolean(currentProfile && currentProfile.uid === player.uid);

  useEffect(() => {
    setPlayer(targetPlayer);
    setFollowing(isFollowingInitial);
    setLiked(false);
    setErrorMsg('');

    if (!currentProfile || currentProfile.uid === targetPlayer.uid) {
      setLoadingStatus(false);
      return;
    }

    let cancelled = false;
    setLoadingStatus(true);
    getPlayerSocialStatus(currentProfile.uid, targetPlayer.uid)
      .then((status) => {
        if (!cancelled) {
          setLiked(status.liked);
          setFollowing(status.following);
        }
      })
      .catch(() => {
        // Fallback smoothly if status check fails
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingStatus(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [targetPlayer.uid, currentProfile?.uid]);

  const playerClass = Math.floor((player.wins || 0) / 10);
  const isSPlus = Boolean(player.sp);
  const genderOption =
    GENDER_OPTIONS.find((g) => g.value === (player.gender || 'unspecified')) || GENDER_OPTIONS[0];
  const likesCount = player.likesCount ?? 0;
  const followersCount = player.followersCount ?? 0;

  const handleToggleLike = async () => {
    if (!currentProfile) {
      onRequireGoogleLogin();
      return;
    }
    if (isOwnProfile || busyAction || loadingStatus) return;
    setBusyAction('like');
    setErrorMsg('');
    try {
      const nextLiked = await toggleProfileLike(currentProfile.uid, player.uid, liked);
      const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));
      const updatedTarget: PlayerProfile = {
        ...player,
        likesCount: nextCount,
      };
      setLiked(nextLiked);
      setPlayer(updatedTarget);
      onSocialChange(updatedTarget, following);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o gosto. Tenta novamente.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFollow = async () => {
    if (!currentProfile) {
      onRequireGoogleLogin();
      return;
    }
    if (isOwnProfile || busyAction || loadingStatus) return;
    setBusyAction('follow');
    setErrorMsg('');
    try {
      const nextFollowing = await toggleFollowPlayer(
        currentProfile.uid,
        player.uid,
        following
      );
      const nextCount = Math.max(0, followersCount + (nextFollowing ? 1 : -1));
      const updatedTarget: PlayerProfile = {
        ...player,
        followersCount: nextCount,
      };
      setFollowing(nextFollowing);
      setPlayer(updatedTarget);
      onSocialChange(updatedTarget, nextFollowing);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o seguimento. Tenta novamente.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
      onClick={onClose}
    >
      <div
        className="panel max-w-md w-full p-6 space-y-5 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar perfil"
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-[#09281c] border border-[#d9b04c]/35 text-[#a9c4b6] hover:text-white hover:border-[#f7df94]"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header: Avatar + Name + Badges */}
        <div className="flex items-center gap-4 pr-8">
          {player.photoURL ? (
            <img
              src={player.photoURL}
              alt={player.displayName}
              className="w-16 h-16 rounded-full border-2 border-[#f7df94] object-cover shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full border-2 border-[#f7df94] bg-[#072116] flex items-center justify-center text-2xl font-bold text-[#f7df94] shrink-0">
              {player.displayName?.[0]?.toUpperCase() || 'J'}
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <h3 className="text-2xl font-bold m-0 truncate text-white">{player.displayName}</h3>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-[#d9b04c]/60 bg-[#05140e] text-[#f7df94] inline-flex items-center gap-1">
                {isSPlus ? (
                  <>
                    <Crown className="w-3 h-3" /> Classe S+
                  </>
                ) : (
                  `Classe ${playerClass}`
                )}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border border-[#d9b04c]/35 bg-[#04140e] text-[#a9c4b6]">
                Género: {genderOption.label}
              </span>
            </div>
          </div>
        </div>

        {/* Social Highlights */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#a9c4b6]">
              <Heart className={`w-4 h-4 ${liked ? 'text-rose-400 fill-rose-400' : 'text-rose-400'}`} />
              <span>Likes</span>
            </div>
            <span className="text-base font-extrabold text-white">{likesCount}</span>
          </div>
          <div className="p-3 rounded-xl bg-[#04140e] border border-[#d9b04c]/30 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#a9c4b6]">
              <Users className="w-4 h-4 text-[#f7df94]" />
              <span>Seguidores</span>
            </div>
            <span className="text-base font-extrabold text-white">{followersCount}</span>
          </div>
        </div>

        {/* Game Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="p-2.5 rounded-xl bg-[#04140e]/80 border border-[#d9b04c]/20">
            <div className="text-[10px] uppercase tracking-wider text-[#a9c4b6]">Pontos</div>
            <div className="text-sm font-bold text-[#f7df94] mt-0.5 flex items-center justify-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              {player.pts ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#04140e]/80 border border-[#d9b04c]/20">
            <div className="text-[10px] uppercase tracking-wider text-[#a9c4b6]">Damas</div>
            <div className="text-sm font-bold text-white mt-0.5">{player.wins ?? 0}V</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#04140e]/80 border border-[#d9b04c]/20">
            <div className="text-[10px] uppercase tracking-wider text-[#a9c4b6]">Ludo</div>
            <div className="text-sm font-bold text-white mt-0.5">{player.ludoWins ?? 0}V</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[#04140e]/80 border border-[#d9b04c]/20">
            <div className="text-[10px] uppercase tracking-wider text-[#a9c4b6]">Série</div>
            <div className="text-sm font-bold text-[#f7df94] mt-0.5 flex items-center justify-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {player.streak ?? 0}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-xl bg-red-950/65 border border-red-400/45 text-xs text-red-100">
            {errorMsg}
          </div>
        )}

        {/* Social Actions */}
        {isOwnProfile ? (
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#a9c4b6]">Este é o teu perfil público no salão.</span>
            <button type="button" onClick={onClose} className="ghost py-2 px-4 text-xs">
              Fechar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={busyAction !== null || loadingStatus}
              className={`py-2.5 px-4 text-xs flex items-center justify-center gap-2 ${
                liked ? 'gold' : 'dk'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-current' : 'text-rose-400'}`} />
              {busyAction === 'like'
                ? 'A guardar…'
                : liked
                ? 'Gostaste'
                : 'Dar Like'}
            </button>

            <button
              type="button"
              onClick={handleToggleFollow}
              disabled={busyAction !== null || loadingStatus}
              className={`py-2.5 px-4 text-xs flex items-center justify-center gap-2 ${
                following ? 'ghost border-[#f7df94]' : 'gold'
              }`}
            >
              {following ? (
                <UserCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <UserPlus className="w-4 h-4" />
              )}
              {busyAction === 'follow'
                ? 'A guardar…'
                : following
                ? 'A Seguir'
                : 'Seguir Jogador'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
export default PlayerProfileModal;
