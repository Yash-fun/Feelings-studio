import React, { useEffect, useRef, useState } from 'react';
import type { CharacterParts, KidFeelingId } from '../types/pictureStudio';
import type { PuppetMoveEvent, PuppetMoveId } from '../types/filmRoom';
import { PUPPET_MOVES } from '../lib/filmLogic';
import { kidAudio } from '../lib/kidAudio';
import { musicEngine } from '../lib/musicEngine';
import { Play, Square } from 'lucide-react';
import { CharacterCanvasStage } from './CharacterCanvasStage';
import { PuppetMoveSvg } from './FilmIllustrations';
import { GiantMicSvg } from './MusicIllustrations';
import { NextArrowSvg } from './KidIllustrations';

export interface PuppetShowResult {
  audioBlob: Blob | null;
  puppetMoves: PuppetMoveEvent[];
  durationSeconds: number;
}

interface FilmPuppetStageProps {
  feeling: KidFeelingId;
  parts: CharacterParts;
  onComplete: (result: PuppetShowResult) => void;
}

export const FilmPuppetStage: React.FC<FilmPuppetStageProps> = ({
  feeling,
  parts,
  onComplete,
}) => {
  const [activeMove, setActiveMove] = useState<PuppetMoveId | null>('wave');
  const [isRecording, setIsRecording] = useState(false);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMoves, setRecordedMoves] = useState<PuppetMoveEvent[]>([]);
  const [durationSeconds, setDurationSeconds] = useState(4);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  const recStartRef = useRef<number>(0);
  const liveMovesRef = useRef<PuppetMoveEvent[]>([]);
  const audioEnergyRef = useRef<number>(0);
  const playbackTimersRef = useRef<number[]>([]);

  const clearPlaybackTimers = () => {
    for (const id of playbackTimersRef.current) {
      window.clearTimeout(id);
    }
    playbackTimersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearPlaybackTimers();
      musicEngine.stopPlayback();
    };
  }, []);

  const handleTapMove = (move: PuppetMoveId, spokenWord: string) => {
    kidAudio.playPop(540);
    if (!isRecording) {
      kidAudio.speak(spokenWord);
    }
    setActiveMove(move);
    if (isRecording) {
      liveMovesRef.current.push({
        move,
        offsetMs: Math.max(0, Math.round(performance.now() - recStartRef.current)),
      });
    }
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      kidAudio.playPop(560);
      const res = await musicEngine.stopRecording();
      setIsRecording(false);
      setVoiceLevel(0);
      audioEnergyRef.current = 0;
      const finalMoves =
        liveMovesRef.current.length > 0
          ? [...liveMovesRef.current]
          : [{ move: activeMove ?? 'wave', offsetMs: 0 }];
      setRecordedMoves(finalMoves);
      if (res) {
        setRecordedBlob(res.blob);
        setDurationSeconds(res.durationSeconds);
      }
      return;
    }

    clearPlaybackTimers();
    musicEngine.stopPlayback();
    setIsPlayingPreview(false);
    setRecordedBlob(null);
    kidAudio.playPop(600);
    recStartRef.current = performance.now();
    liveMovesRef.current = [{ move: activeMove ?? 'wave', offsetMs: 0 }];
    setIsRecording(true);

    await musicEngine.startRecording(feeling, {
      onLevel: (lvl) => {
        setVoiceLevel(lvl);
        audioEnergyRef.current = lvl;
      },
      onAutoStop: (res) => {
        setIsRecording(false);
        setVoiceLevel(0);
        audioEnergyRef.current = 0;
        setRecordedBlob(res.blob);
        setDurationSeconds(res.durationSeconds);
        setRecordedMoves(
          liveMovesRef.current.length > 0
            ? [...liveMovesRef.current]
            : [{ move: 'dance', offsetMs: 0 }]
        );
      },
    });
  };

  const handlePreviewPlayback = async () => {
    if (isPlayingPreview) {
      clearPlaybackTimers();
      musicEngine.stopPlayback();
      setIsPlayingPreview(false);
      audioEnergyRef.current = 0;
      return;
    }
    if (!recordedBlob) return;
    setIsPlayingPreview(true);
    clearPlaybackTimers();

    const moves = recordedMoves.length > 0 ? recordedMoves : [{ move: 'dance' as PuppetMoveId, offsetMs: 0 }];
    for (const ev of moves) {
      const id = window.setTimeout(() => {
        setActiveMove(ev.move);
      }, ev.offsetMs);
      playbackTimersRef.current.push(id);
    }

    await musicEngine.playRecordingBlob(recordedBlob, 'normal', {
      onLevel: (lvl) => {
        audioEnergyRef.current = lvl;
      },
      onEnded: () => {
        clearPlaybackTimers();
        setIsPlayingPreview(false);
        audioEnergyRef.current = 0;
      },
    });
  };

  const handleFinishPuppetShow = () => {
    clearPlaybackTimers();
    musicEngine.stopPlayback();
    kidAudio.tapAndSpeak('Awesome puppet show!', 620);
    onComplete({
      audioBlob: recordedBlob,
      puppetMoves:
        recordedMoves.length > 0
          ? recordedMoves
          : [{ move: activeMove ?? 'dance', offsetMs: 0 }],
      durationSeconds,
    });
  };

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center gap-4">
      {/* Calm Puppet Theater Stage (No camera on the child!) */}
      <div className="relative w-full aspect-[16/10] max-h-[44vh] rounded-[28px] overflow-hidden border-4 border-white shadow-lg bg-violet-50">
        {/* Decorative soft theater curtains on left & right edges */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-7 bg-gradient-to-r from-rose-600 to-rose-500/80 z-10 pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-7 bg-gradient-to-l from-rose-600 to-rose-500/80 z-10 pointer-events-none"
        />

        <CharacterCanvasStage
          feeling={feeling}
          parts={parts}
          story="gets-hug"
          drawingDataUrl={null}
          playing={isRecording || isPlayingPreview || activeMove !== null}
          danceMode={false}
          puppetMove={activeMove}
          audioEnergyRef={audioEnergyRef}
          className="w-full h-full block"
        />

        {isRecording && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-red-600 text-white px-4 py-1 rounded-full text-xs font-extrabold shadow animate-pulse">
            Recording voice & moves...
          </div>
        )}
      </div>

      {/* Row of 4 Big Picture Move Buttons: Walk, Jump, Wave, Dance */}
      <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
        {PUPPET_MOVES.map((m) => {
          const selected = activeMove === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleTapMove(m.id, m.spokenWord)}
              aria-label={m.therapistLabel}
              data-testid={`puppet-move-${m.id}`}
              style={{
                backgroundColor: m.cardBg,
                borderColor: selected ? m.borderHex : '#FFFFFF',
              }}
              className={`min-w-[120px] min-h-[104px] p-3 rounded-3xl border-4 shadow-md flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform ${
                selected ? 'ring-4 ring-violet-300 scale-[1.02]' : ''
              }`}
            >
              <PuppetMoveSvg move={m.id} className="w-16 h-16" />
              <span className="text-[11px] font-bold text-slate-700">{m.therapistLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Giant Mic Record Button + Optional Play & Decorate */}
      <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
        <button
          type="button"
          onClick={() => void handleToggleRecord()}
          aria-label={isRecording ? 'Stop puppet recording' : 'Record puppet voice'}
          data-testid="puppet-record-btn"
          className={`relative min-w-[136px] min-h-[112px] px-6 py-3 rounded-[32px] border-4 border-white shadow-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform ${
            isRecording ? 'bg-red-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
        >
          {isRecording && (
            <span
              aria-hidden="true"
              style={{ transform: `scale(${1 + voiceLevel * 0.45})` }}
              className="absolute inset-0 rounded-[32px] bg-red-400/35 pointer-events-none transition-transform duration-75"
            />
          )}
          <span className="relative z-10">
            {isRecording ? (
              <Square className="w-11 h-11 fill-white text-white" aria-hidden="true" />
            ) : (
              <GiantMicSvg className="w-14 h-14" />
            )}
          </span>
          <span className="relative z-10 text-[11px] font-extrabold">
            {isRecording ? 'Stop' : recordedBlob ? 'Record again' : 'Speak & act'}
          </span>
        </button>

        {recordedBlob && !isRecording && (
          <>
            <button
              type="button"
              onClick={() => void handlePreviewPlayback()}
              aria-label={isPlayingPreview ? 'Stop preview' : 'Play puppet preview'}
              data-testid="puppet-preview-btn"
              className="min-w-[120px] min-h-[104px] px-5 py-3 rounded-3xl bg-emerald-500 hover:bg-emerald-600 border-4 border-white shadow-lg text-white flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              {isPlayingPreview ? (
                <Square className="w-10 h-10 fill-white text-white" aria-hidden="true" />
              ) : (
                <Play className="w-10 h-10 fill-white text-white ml-0.5" aria-hidden="true" />
              )}
              <span className="text-[11px] font-extrabold">
                {isPlayingPreview ? 'Stop' : 'Watch'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleFinishPuppetShow}
              aria-label="Decorate puppet movie"
              data-testid="puppet-done-btn"
              className="min-w-[124px] min-h-[104px] px-5 py-3 rounded-3xl bg-amber-400 hover:bg-amber-500 border-4 border-white shadow-lg text-slate-900 flex flex-col items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              <NextArrowSvg className="w-10 h-10 text-slate-900" />
              <span className="text-[11px] font-extrabold">Decorate</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};
