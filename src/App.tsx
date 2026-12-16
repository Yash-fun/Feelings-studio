import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import type {
  KidEpisode,
  KidScreenId,
  KidStudioDraft,
  TherapistTrackerState,
} from './types/pictureStudio';
import type { KidSongRecord, MusicEngagementStats } from './types/musicRoom';
import type { FilmEngagementStats, KidFilmRecord } from './types/filmRoom';
import type {
  AppView,
  ChildRoleId,
  EpisodeMediaPayload,
  EpisodeMetadata,
  SessionMetricRecord,
} from './types/studio';
import {
  clearKidDraft,
  loadKidDraft,
  loadKidEpisodes,
  loadTherapistTracker,
  saveKidDraft,
  saveKidEpisodes,
  saveTherapistTracker,
} from './lib/kidStorage';
import {
  clearAllSongBlobsFromIdb,
  deleteSongBlobFromIdb,
  loadKidSongs,
  loadMusicStats,
  saveKidSongs,
  saveMusicStats,
} from './lib/musicStorage';
import {
  clearAllFilmMediaFromIdb,
  deleteFilmMediaFromIdb,
  loadFilmStats,
  loadKidFilms,
  saveFilmStats,
  saveKidFilms,
} from './lib/filmStorage';
import { clampVolumeLimit, getFavouriteLabelSpec } from './lib/musicLogic';
import { getFilmModeSpec } from './lib/filmLogic';
import {
  createDefaultKidStudioDraft,
  getKidStorySpec,
  hasActiveKidDraft,
} from './lib/pictureStudioLogic';
import { getHrefForView, getPageSeoMeta, resolveViewFromPath } from './lib/routing';
import { useAdultAuth } from './components/AdultAuthContext';
import {
  deleteEpisodeMediaFromIdb,
  loadInitialStudioState,
  persistEpisodesList,
  persistSessionsList,
  saveEpisodeMediaToIdb,
} from './lib/storage';
import { kidAudio } from './lib/kidAudio';
import { musicEngine } from './lib/musicEngine';
import { TopNav } from './components/TopNav';
import { SiteFooter } from './components/SiteFooter';
import { LandingView } from './components/LandingView';
import { PictureStudioApp } from './components/PictureStudioApp';
import { MusicRoomApp } from './components/MusicRoomApp';
import { FilmRoomApp } from './components/FilmRoomApp';
import { TherapistCornerView } from './components/TherapistCornerView';
import { StopMotionStudio } from './components/StopMotionStudio';
import { GalleryView } from './components/GalleryView';
import { TherapistDashboard } from './components/TherapistDashboard';
import { EpisodePlayerModal } from './components/EpisodePlayerModal';
import { NotFoundView } from './components/NotFoundView';
import { AdultLockModal } from './components/AdultLockModal';
import { EditableLayersStudio } from './components/EditableLayersStudio';
import { AnimateVideoStudio } from './components/AnimateVideoStudio';
import { ClayQuestGame } from './components/ClayQuestGame';
import { PlayLearnStudio } from './components/PlayLearnStudio';
import { CloudWorkspaceSection } from './components/CloudWorkspaceSection';

interface ToastBanner {
  type: 'success' | 'error';
  message: string;
}

type AdultUnlockTarget = 'therapist-corner' | 'front-page' | 'adult-portal';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    resolveViewFromPath(window.location.pathname)
  );
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname);
  const [selectedRole, setSelectedRole] = useState<ChildRoleId>('builder');
  const [toast, setToast] = useState<ToastBanner | null>(null);
  const {
    activeChild,
    kidsSpaceLocked,
    setKidsSpaceLocked,
    recordActivityForActiveChild,
  } = useAdultAuth();
  const [pendingUnlockTarget, setPendingUnlockTarget] = useState<AdultUnlockTarget | null>(null);

  // Picture-first 6-screen Kids Studio, Music Room & Film Room state (100% local on-device)
  const [kidEpisodes, setKidEpisodes] = useState<KidEpisode[]>(() => loadKidEpisodes());
  const [kidSongs, setKidSongs] = useState<KidSongRecord[]>(() => loadKidSongs());
  const [kidFilms, setKidFilms] = useState<KidFilmRecord[]>(() => loadKidFilms());
  const [kidDraft, setKidDraft] = useState<KidStudioDraft>(() => loadKidDraft());
  const [tracker, setTracker] = useState<TherapistTrackerState>(() => loadTherapistTracker());
  const [musicStats, setMusicStats] = useState<MusicEngagementStats>(() => loadMusicStats());
  const [filmStats, setFilmStats] = useState<FilmEngagementStats>(() => loadFilmStats());
  const [pendingDanceSong, setPendingDanceSong] = useState<KidSongRecord | null>(null);
  const [pendingPremiereFilm, setPendingPremiereFilm] = useState<KidFilmRecord | null>(null);
  const [showTherapistCorner, setShowTherapistCorner] = useState<boolean>(false);

  // Stop-Motion Camera Studio, Gallery & Therapist Dashboard state
  const [initialStudio] = useState(() => loadInitialStudioState());
  const [cameraEpisodes, setCameraEpisodes] = useState<EpisodeMetadata[]>(initialStudio.episodes);
  const [sessions, setSessions] = useState<SessionMetricRecord[]>(initialStudio.sessions);
  const [playingEpisode, setPlayingEpisode] = useState<EpisodeMetadata | null>(null);
  const [premiereMode, setPremiereMode] = useState<boolean>(false);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Sync dynamic document title & meta description per active route
  useEffect(() => {
    const seo = getPageSeoMeta(activeView);
    document.title = seo.title;

    const updateMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.content = content;
    };

    updateMeta('meta[name="description"]', seo.description);
    updateMeta('meta[property="og:title"]', seo.title);
    updateMeta('meta[property="og:description"]', seo.description);
    updateMeta('meta[name="twitter:title"]', seo.title);
    updateMeta('meta[name="twitter:description"]', seo.description);
  }, [activeView]);

  // Handle browser back / forward navigation (keeps locked Kids Space isolated from adult pages)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      const resolved = resolveViewFromPath(path);
      if (
        kidsSpaceLocked &&
        resolved !== 'kid-studio' &&
        resolved !== 'play-learn' &&
        resolved !== 'music-room' &&
        resolved !== 'film-room'
      ) {
        try {
          window.history.pushState({}, '', getHrefForView('kid-studio'));
        } catch {
          // Ignore sandbox history restrictions
        }
        setPendingUnlockTarget('adult-portal');
        return;
      }
      setCurrentPath(path);
      setActiveView(resolved);
      setShowTherapistCorner(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [kidsSpaceLocked]);

  const navigateTo = useCallback((view: Exclude<AppView, 'not-found'>) => {
    const nextPath = getHrefForView(view);
    if (window.location.pathname !== nextPath) {
      try {
        window.history.pushState({}, '', nextPath);
      } catch {
        // Ignore history restrictions in sandboxed environments
      }
    }
    setCurrentPath(nextPath);
    setActiveView(view);
    setShowTherapistCorner(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleStartKidsSpaceForChild = useCallback(() => {
    setKidsSpaceLocked(true);
    navigateTo('kid-studio');
  }, [navigateTo, setKidsSpaceLocked]);

  const handleRequestOpenAdultCorner = useCallback(() => {
    setPendingUnlockTarget('therapist-corner');
  }, []);

  const handleRequestExitKidsSpaceToFrontPage = useCallback(() => {
    if (kidsSpaceLocked) {
      setPendingUnlockTarget('front-page');
    } else {
      navigateTo('landing');
    }
  }, [kidsSpaceLocked, navigateTo]);

  const handleAdultLockUnlocked = useCallback(() => {
    const target = pendingUnlockTarget;
    setPendingUnlockTarget(null);
    if (target === 'therapist-corner') {
      setShowTherapistCorner(true);
    } else if (target === 'adult-portal') {
      setKidsSpaceLocked(false);
      navigateTo('therapist');
    } else if (target === 'front-page') {
      setKidsSpaceLocked(false);
      navigateTo('landing');
    }
  }, [navigateTo, pendingUnlockTarget, setKidsSpaceLocked]);

  const handleStartWithRole = useCallback(
    (role: ChildRoleId) => {
      setSelectedRole(role);
      navigateTo('studio');
    },
    [navigateTo]
  );

  const handleUpdateKidDraft = useCallback(
    (updater: (prev: KidStudioDraft) => KidStudioDraft) => {
      setKidDraft((prev) => {
        const next = updater(prev);
        saveKidDraft(next);
        return next;
      });
    },
    []
  );

  const handleResetKidDraft = useCallback((nextScreen: KidScreenId = 'feeling') => {
    const fresh: KidStudioDraft = { ...createDefaultKidStudioDraft(), screen: nextScreen };
    if (nextScreen === 'feeling') {
      clearKidDraft();
    } else {
      saveKidDraft(fresh);
    }
    setKidDraft(fresh);
  }, []);

  const updateTracker = useCallback(
    (updater: (prev: TherapistTrackerState) => TherapistTrackerState) => {
      setTracker((prev) => {
        const next = updater(prev);
        saveTherapistTracker(next);
        return next;
      });
    },
    []
  );

  const handleSilentTickSecond = useCallback(() => {
    setTracker((prev) => {
      const next = { ...prev, activeSeconds: prev.activeSeconds + 1 };
      if (next.activeSeconds % 10 === 0) {
        saveTherapistTracker(next);
      }
      return next;
    });
  }, []);

  const handleSaveKidEpisode = useCallback(
    (episode: KidEpisode, sessionActiveSeconds: number) => {
      const minutes = Math.max(1, Math.round(sessionActiveSeconds / 60));
      setKidEpisodes((prev) => {
        const updated = [episode, ...prev];
        saveKidEpisodes(updated);
        return updated;
      });

      updateTracker((prev) => ({
        ...prev,
        sessionLog: [
          ...prev.sessionLog,
          {
            id: `klog-${episode.id}`,
            date: episode.createdAt,
            feeling: episode.feeling,
            story: episode.story,
            prompts: prev.totalPrompts,
            activeMinutes: minutes,
          },
        ],
      }));

      // Quietly sync privately under the active child (if an adult selected one) — never blocks kids
      if (activeChild) {
        const storyLabel = getKidStorySpec(episode.story).therapistLabel;
        void recordActivityForActiveChild({
          activityType: 'episode',
          title: `Kids Studio: ${storyLabel}`,
          date: episode.createdAt,
          feeling: episode.feeling,
          phase: 'pilot',
          activeMinutes: minutes,
          therapistPrompts: tracker.totalPrompts,
          framesCaptured: 0,
          durationSeconds: Math.max(10, Math.round(sessionActiveSeconds)),
          learningStatus: 'exploring',
          detailLabel: storyLabel,
          notes: `Created in Picture Studio (${storyLabel}).`,
        }).catch(() => {
          // Offline / background sync errors never interrupt child play
        });
      }
    },
    [activeChild, recordActivityForActiveChild, tracker.totalPrompts, updateTracker]
  );

  const updateMusicStats = useCallback(
    (updater: (prev: MusicEngagementStats) => MusicEngagementStats) => {
      setMusicStats((prev) => {
        const next = updater(prev);
        saveMusicStats(next);
        return next;
      });
    },
    []
  );

  const handleSaveKidSong = useCallback(
    (song: KidSongRecord) => {
      setKidSongs((prev) => {
        const updated = [song, ...prev];
        saveKidSongs(updated);
        return updated;
      });
      updateMusicStats((prev) => ({
        ...prev,
        songsRecorded: prev.songsRecorded + 1,
      }));

      if (activeChild) {
        const label = getFavouriteLabelSpec(song.pictureLabel).therapistLabel;
        void recordActivityForActiveChild({
          activityType: 'song',
          title: `Music Room: ${label}`,
          date: song.createdAt,
          feeling: song.feeling,
          phase: 'pilot',
          activeMinutes: Math.max(1, Math.ceil(song.durationSeconds / 60)),
          therapistPrompts: 0,
          framesCaptured: 0,
          durationSeconds: song.durationSeconds,
          learningStatus: 'exploring',
          detailLabel: label,
          notes: `Recorded ${song.durationSeconds}s song (${song.activity}) on device.`,
        }).catch(() => {});
      }
    },
    [activeChild, recordActivityForActiveChild, updateMusicStats]
  );

  const handleRecordPadTap = useCallback(() => {
    updateMusicStats((prev) => ({
      ...prev,
      padsTapped: prev.padsTapped + 1,
    }));
  }, [updateMusicStats]);

  const handleRecordSingingSeconds = useCallback(
    (seconds: number) => {
      updateMusicStats((prev) => ({
        ...prev,
        singingSeconds: prev.singingSeconds + Math.max(1, Math.round(seconds)),
      }));
    },
    [updateMusicStats]
  );

  const handleChangeVolumeLimit = useCallback(
    (limit: number) => {
      const clamped = clampVolumeLimit(limit);
      musicEngine.setVolumeLimit(clamped);
      updateMusicStats((prev) => ({ ...prev, volumeLimit: clamped }));
    },
    [updateMusicStats]
  );

  const handleTestMicPermission = useCallback(async () => {
    const status = await musicEngine.requestMicPermission();
    updateMusicStats((prev) => ({ ...prev, micPermissionStatus: status }));
  }, [updateMusicStats]);

  const handleDeleteKidSong = useCallback(async (id: string) => {
    await deleteSongBlobFromIdb(id);
    setKidSongs((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      saveKidSongs(updated);
      return updated;
    });
  }, []);

  const handleDeleteAllKidSongs = useCallback(async () => {
    await clearAllSongBlobsFromIdb();
    setKidSongs([]);
    saveKidSongs([]);
  }, []);

  const handleOpenMusicRoom = useCallback(
    (songForDance: KidSongRecord | null = null) => {
      setPendingDanceSong(songForDance);
      navigateTo('music-room');
    },
    [navigateTo]
  );

  const updateFilmStats = useCallback(
    (updater: (prev: FilmEngagementStats) => FilmEngagementStats) => {
      setFilmStats((prev) => {
        const next = updater(prev);
        saveFilmStats(next);
        return next;
      });
    },
    []
  );

  const handleSaveKidFilm = useCallback(
    (film: KidFilmRecord) => {
      setKidFilms((prev) => {
        const updated = [film, ...prev];
        saveKidFilms(updated);
        return updated;
      });
      updateFilmStats((prev) => ({
        ...prev,
        clipsMade: prev.clipsMade + 1,
      }));

      if (activeChild) {
        const modeLabel = getFilmModeSpec(film.mode).therapistLabel;
        void recordActivityForActiveChild({
          activityType: 'film',
          title: `Film Room: ${modeLabel}`,
          date: film.createdAt,
          feeling: film.feeling,
          phase: 'pilot',
          activeMinutes: Math.max(1, Math.ceil(film.durationSeconds / 60)),
          therapistPrompts: 0,
          framesCaptured: film.frameCount,
          durationSeconds: film.durationSeconds,
          learningStatus: 'exploring',
          detailLabel: modeLabel,
          notes: `Filmed ${film.durationSeconds}s clip (${modeLabel}).`,
        }).catch(() => {});
      }
    },
    [activeChild, recordActivityForActiveChild, updateFilmStats]
  );

  const handleRecordFilmFrame = useCallback(() => {
    updateFilmStats((prev) => ({
      ...prev,
      framesTaken: prev.framesTaken + 1,
    }));
  }, [updateFilmStats]);

  const handleToggleAllowFrontCamera = useCallback(() => {
    updateFilmStats((prev) => ({
      ...prev,
      allowFrontCamera: !prev.allowFrontCamera,
    }));
  }, [updateFilmStats]);

  const handleDeleteKidFilm = useCallback(async (id: string) => {
    await deleteFilmMediaFromIdb(id);
    setKidFilms((prev) => {
      const updated = prev.filter((f) => f.id !== id);
      saveKidFilms(updated);
      return updated;
    });
  }, []);

  const handleDeleteAllKidFilms = useCallback(async () => {
    await clearAllFilmMediaFromIdb();
    setKidFilms([]);
    saveKidFilms([]);
  }, []);

  const handleOpenFilmRoom = useCallback(
    (filmForPremiere: KidFilmRecord | null = null) => {
      setPendingPremiereFilm(filmForPremiere);
      navigateTo('film-room');
    },
    [navigateTo]
  );

  const handleOpenKidsGallery = useCallback(() => {
    handleUpdateKidDraft((prev) => ({ ...prev, screen: 'gallery' }));
    navigateTo('kid-studio');
  }, [handleUpdateKidDraft, navigateTo]);

  const handleToggleSound = () => {
    updateTracker((prev) => {
      const nextSound = !prev.soundEnabled;
      kidAudio.setEnabled(nextSound);
      musicEngine.setEnabled(nextSound);
      return { ...prev, soundEnabled: nextSound };
    });
  };

  const handleCameraEpisodeSaved = async (meta: EpisodeMetadata, media: EpisodeMediaPayload) => {
    try {
      await saveEpisodeMediaToIdb(media);
      const updatedEpisodes = [meta, ...cameraEpisodes];
      setCameraEpisodes(updatedEpisodes);
      persistEpisodesList(updatedEpisodes);

      const newSession: SessionMetricRecord = {
        id: `sess-${meta.id}`,
        date: meta.createdAt,
        label: `Ep ${meta.episodeNumber}: ${meta.title}`,
        phase: 'pilot',
        activeMinutes: meta.activeMinutes,
        therapistPrompts: meta.therapistPrompts,
        framesCaptured: meta.frameCount,
        clipsCompleted: 1,
        feelingTagged: meta.feeling,
        learningStatus: meta.learningStatus,
        notes: meta.reflectionNote,
        episodeId: meta.id,
      };
      const updatedSessions = [...sessions, newSession];
      setSessions(updatedSessions);
      persistSessionsList(updatedSessions);

      if (activeChild) {
        void recordActivityForActiveChild({
          activityType: 'film',
          title: `Stop-Motion: ${meta.title}`,
          date: meta.createdAt,
          feeling: meta.feeling,
          phase: 'pilot',
          activeMinutes: meta.activeMinutes,
          therapistPrompts: meta.therapistPrompts,
          framesCaptured: meta.frameCount,
          durationSeconds: Math.max(1, Math.round(meta.frameCount / Math.max(1, meta.fps))),
          learningStatus: meta.learningStatus,
          detailLabel: meta.storyPrompt,
          notes: meta.reflectionNote,
        }).catch(() => {});
      }

      showNotice('success', `Saved “${meta.title}” privately on this device.`);
    } catch {
      showNotice('error', 'Could not save the episode locally. Please check browser storage space.');
    }
  };

  const handleDeleteCameraEpisode = async (id: string) => {
    try {
      const target = cameraEpisodes.find((ep) => ep.id === id);
      await deleteEpisodeMediaFromIdb(id);
      const updated = cameraEpisodes.filter((ep) => ep.id !== id);
      setCameraEpisodes(updated);
      persistEpisodesList(updated);
      if (playingEpisode?.id === id) {
        setPlayingEpisode(null);
      }
      showNotice('success', target ? `Removed “${target.title}” from this device.` : 'Episode removed.');
    } catch {
      showNotice('error', 'Could not delete the episode. Please try again.');
    }
  };

  const handleAddManualSession = (record: SessionMetricRecord) => {
    const updated = [...sessions, record];
    setSessions(updated);
    persistSessionsList(updated);
    showNotice('success', `Session “${record.label}” added to local records.`);
  };

  const handlePlayEpisode = (episode: EpisodeMetadata, premiere = false) => {
    setPlayingEpisode(episode);
    setPremiereMode(premiere);
  };

  // Dedicated distraction-free, zero-reading Picture-First Kids Studio, Music Room & Film Room
  if (activeView === 'kid-studio' || activeView === 'music-room' || activeView === 'film-room') {
    return (
      <>
        {activeView === 'kid-studio' ? (
          <PictureStudioApp
            episodes={kidEpisodes}
            songs={kidSongs}
            films={kidFilms}
            tracker={tracker}
            draft={kidDraft}
            onChangeDraft={handleUpdateKidDraft}
            onResetDraft={handleResetKidDraft}
            onSaveEpisode={handleSaveKidEpisode}
            onOpenMusicRoom={() => handleOpenMusicRoom(null)}
            onOpenFilmRoom={() => handleOpenFilmRoom(null)}
            onPlaySongInDanceParty={(song) => handleOpenMusicRoom(song)}
            onPlayFilmInPremiere={(film) => handleOpenFilmRoom(film)}
            onOpenTherapist={handleRequestOpenAdultCorner}
            onExitToFrontPage={handleRequestExitKidsSpaceToFrontPage}
            onSilentTickSecond={handleSilentTickSecond}
          />
        ) : activeView === 'music-room' ? (
          <MusicRoomApp
            characterParts={kidDraft.parts}
            initialFeeling={kidDraft.feeling}
            drawingDataUrl={kidDraft.drawingDataUrl}
            songs={kidSongs}
            initialDanceSong={pendingDanceSong}
            tracker={tracker}
            musicStats={musicStats}
            onSaveSong={handleSaveKidSong}
            onRecordPadTap={handleRecordPadTap}
            onRecordSingingSeconds={handleRecordSingingSeconds}
            onOpenTherapist={handleRequestOpenAdultCorner}
            onOpenGallery={handleOpenKidsGallery}
            onOpenKidsStudio={() => navigateTo('kid-studio')}
            onOpenFilmRoom={() => handleOpenFilmRoom(null)}
            onExitToFrontPage={handleRequestExitKidsSpaceToFrontPage}
            onSilentTickSecond={handleSilentTickSecond}
          />
        ) : (
          <FilmRoomApp
            feeling={kidDraft.feeling}
            parts={kidDraft.parts}
            soundEnabled={tracker.soundEnabled}
            onToggleSound={handleToggleSound}
            filmStats={filmStats}
            initialPremiereFilm={pendingPremiereFilm}
            onClearInitialPremiereFilm={() => setPendingPremiereFilm(null)}
            onFrameCaptured={handleRecordFilmFrame}
            onSaveFilm={handleSaveKidFilm}
            onOpenKidsStudio={() => navigateTo('kid-studio')}
            onOpenMusicRoom={() => handleOpenMusicRoom(null)}
            onOpenGallery={handleOpenKidsGallery}
            onReturnToFrontPage={handleRequestExitKidsSpaceToFrontPage}
            onOpenTherapistCorner={handleRequestOpenAdultCorner}
          />
        )}

        {pendingUnlockTarget && (
          <AdultLockModal
            childNickname={activeChild?.nickname}
            destinationLabel={
              pendingUnlockTarget === 'therapist-corner'
                ? 'open the Adult Area'
                : pendingUnlockTarget === 'adult-portal'
                  ? 'return to the Adult Dashboard'
                  : 'leave Kids Space'
            }
            onUnlock={handleAdultLockUnlocked}
            onCancel={() => setPendingUnlockTarget(null)}
          />
        )}

        {showTherapistCorner && (
          <TherapistCornerView
            episodes={kidEpisodes}
            songs={kidSongs}
            films={kidFilms}
            tracker={tracker}
            musicStats={musicStats}
            filmStats={filmStats}
            onToggleSound={handleToggleSound}
            onChangeVolumeLimit={handleChangeVolumeLimit}
            onTestMicPermission={handleTestMicPermission}
            onDeleteSong={handleDeleteKidSong}
            onDeleteAllSongs={handleDeleteAllKidSongs}
            onToggleAllowFrontCamera={handleToggleAllowFrontCamera}
            onDeleteFilm={handleDeleteKidFilm}
            onDeleteAllFilms={handleDeleteAllKidFilms}
            onIncrementPrompt={() =>
              updateTracker((prev) => ({ ...prev, totalPrompts: prev.totalPrompts + 1 }))
            }
            onUndoPrompt={() =>
              updateTracker((prev) => ({
                ...prev,
                totalPrompts: Math.max(0, prev.totalPrompts - 1),
              }))
            }
            onToggleParentConsent={() =>
              updateTracker((prev) => ({
                ...prev,
                parentConsentForCamera: !prev.parentConsentForCamera,
              }))
            }
            onOpenCameraStudio={() => {
              setKidsSpaceLocked(false);
              navigateTo('studio');
            }}
            onReturnToFrontPage={() => {
              setKidsSpaceLocked(false);
              navigateTo('landing');
            }}
            onClose={() => setShowTherapistCorner(false)}
          />
        )}
      </>
    );
  }

  // Dedicated full-viewport Game Shell (no website header navigation or marketing footer)
  if (activeView === 'game') {
    return <ClayQuestGame onExitGame={() => navigateTo('landing')} />;
  }

  const nextEpisodeNumber =
    cameraEpisodes.reduce((max, ep) => Math.max(max, ep.episodeNumber), 0) + 1;

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-[#111318] flex flex-col overflow-x-clip">
      <TopNav activeView={activeView} onNavigate={navigateTo} />

      {toast && (
        <div className="fixed bottom-5 right-4 left-4 sm:left-auto sm:max-w-md z-50 no-print">
          <div
            role={toast.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border shadow-lg text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="break-words">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss message"
              className="p-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'landing' && (
          <LandingView
            episodes={cameraEpisodes}
            hasActiveKidDraft={hasActiveKidDraft(kidDraft)}
            onNavigate={navigateTo}
            onStartWithRole={handleStartWithRole}
            onWatchEpisode={(ep) => handlePlayEpisode(ep, false)}
          />
        )}

        {activeView === 'studio' && (
          <StopMotionStudio
            initialRole={selectedRole}
            nextEpisodeNumber={nextEpisodeNumber}
            onEpisodeSaved={handleCameraEpisodeSaved}
            onOpenGallery={() => navigateTo('gallery')}
          />
        )}

        {activeView === 'gallery' && (
          <GalleryView
            episodes={cameraEpisodes}
            onPlayEpisode={handlePlayEpisode}
            onStartNewEpisode={() => navigateTo('studio')}
            onDeleteEpisode={handleDeleteCameraEpisode}
          />
        )}

        {activeView === 'therapist' && (
          <TherapistDashboard
            sessions={sessions}
            musicStats={musicStats}
            films={kidFilms}
            filmStats={filmStats}
            onAddSession={handleAddManualSession}
            onOpenStudio={() => navigateTo('kid-studio')}
            onStartKidsSpace={() => handleStartKidsSpaceForChild()}
            onOpenMusicRoom={() => handleOpenMusicRoom(null)}
            onOpenFilmRoom={() => handleOpenFilmRoom(null)}
            onToggleAllowFrontCamera={handleToggleAllowFrontCamera}
          />
        )}

        {activeView === 'play-learn' && (
          <PlayLearnStudio onBackHome={() => navigateTo('landing')} />
        )}

        {activeView === 'workspace' && (
          <CloudWorkspaceSection onNavigate={navigateTo} standalonePage />
        )}

        {activeView === 'layers' && <EditableLayersStudio />}

        {activeView === 'animate' && <AnimateVideoStudio />}

        {activeView === 'not-found' && (
          <NotFoundView missingPath={currentPath} onNavigate={navigateTo} />
        )}
      </main>

      <SiteFooter onNavigate={navigateTo} />

      {playingEpisode && (
        <EpisodePlayerModal
          episode={playingEpisode}
          playlist={cameraEpisodes}
          premiereMode={premiereMode}
          onSelectEpisode={(ep) => setPlayingEpisode(ep)}
          onClose={() => setPlayingEpisode(null)}
        />
      )}
    </div>
  );
}
