import React, { useState, useEffect, useCallback } from 'react';
import {
  getPetDef, RARITY_COLORS, EGG_TYPES,
  EXPEDITION_DURATIONS, MIN_TEAM_SIZE, MAX_TEAM_SIZE, MAX_EXPEDITIONS,
  calcExpeditionRewards, formatRemaining,
} from '../data';
import type { Pet, Expedition, ExpeditionReward } from '../store';
import { isPetExploring } from '../store';

interface Props {
  grid: (Pet | null)[];
  expeditions: Expedition[];
  onDispatch: (petIds: string[], hours: number) => void;
  onClaim: (expIdx: number) => void;
}

export default function Expedition({ grid, expeditions, onDispatch, onClaim }: Props) {
  const [selectedPetIds, setSelectedPetIds] = useState<Set<string>>(new Set());
  const [selectedDuration, setSelectedDuration] = useState<number>(2);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const availablePets = grid.filter((p): p is Pet => p !== null && !isPetExploring(p.id, expeditions));
  const activeCount = expeditions.filter(e => !e.claimed).length;

  const togglePet = useCallback((id: string) => {
    setSelectedPetIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_TEAM_SIZE) next.add(id);
      return next;
    });
  }, []);

  const selectedPets = availablePets.filter(p => selectedPetIds.has(p.id));

  const canDispatch = selectedPetIds.size >= MIN_TEAM_SIZE && activeCount < MAX_EXPEDITIONS;

  const previewRewards = selectedPets.length >= MIN_TEAM_SIZE
    ? calcExpeditionRewards(selectedPets, selectedDuration)
    : null;

  const handleDispatch = useCallback(() => {
    if (!canDispatch) return;
    onDispatch([...selectedPetIds], selectedDuration);
    setSelectedPetIds(new Set());
  }, [canDispatch, selectedPetIds, selectedDuration, onDispatch]);

  return (
    <div className="page">
      <div className="exp-section">
        <div className="exp-section-title">🧭 组队探险</div>

        {activeCount >= MAX_EXPEDITIONS && (
          <div className="exp-full-hint">
            探险队伍已满（{activeCount}/{MAX_EXPEDITIONS}），请先收取已完成探险
          </div>
        )}

        <div className="exp-pet-pool">
          <div className="exp-pool-header">
            选择宠物（{selectedPetIds.size}/{MAX_TEAM_SIZE}，至少{MIN_TEAM_SIZE}只）
          </div>
          {availablePets.length === 0 ? (
            <div className="exp-empty">没有可派遣的宠物</div>
          ) : (
            <div className="exp-pet-grid">
              {availablePets.map(pet => {
                const def = getPetDef(pet.level);
                const selected = selectedPetIds.has(pet.id);
                return (
                  <button
                    key={pet.id}
                    className={`exp-pet-chip ${selected ? 'exp-pet-selected' : ''}`}
                    style={selected ? { borderColor: RARITY_COLORS[def.rarity], background: RARITY_COLORS[def.rarity] + '20' } : undefined}
                    onClick={() => togglePet(pet.id)}
                  >
                    <span className="exp-pet-emoji">{def.emoji}</span>
                    <span className="exp-pet-label">Lv.{pet.level}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {selectedPets.length > 0 && (
          <div className="exp-team-preview">
            <div className="exp-team-label">探险队伍</div>
            <div className="exp-team-list">
              {selectedPets.map(p => {
                const def = getPetDef(p.level);
                return (
                  <span key={p.id} className="exp-team-member" style={{ borderColor: RARITY_COLORS[def.rarity] }}>
                    {def.emoji} Lv.{p.level}
                  </span>
                );
              })}
            </div>
            <div className="exp-team-stats">
              总等级: <strong>{selectedPets.reduce((s, p) => s + p.level, 0)}</strong>
              {' | '}
              品种数: <strong>{new Set(selectedPets.map(p => getPetDef(p.level).rarity)).size}</strong>
            </div>
          </div>
        )}

        <div className="exp-duration-row">
          {EXPEDITION_DURATIONS.map(d => (
            <button
              key={d.id}
              className={`exp-duration-btn ${selectedDuration === d.hours ? 'exp-duration-active' : ''}`}
              onClick={() => setSelectedDuration(d.hours)}
            >
              <span className="exp-dur-emoji">{d.emoji}</span>
              <span>{d.label}</span>
              <span className="exp-dur-hours">{d.hours}h</span>
            </button>
          ))}
        </div>

        {previewRewards && (
          <div className="exp-reward-preview">
            <span className="exp-preview-label">预估奖励:</span>
            {previewRewards.map((r, i) => (
              <span key={i} className="exp-preview-item">
                {r.type === 'gold' ? `💰 ~${r.amount}` : `🥚 ${EGG_TYPES.find(e => e.id === r.eggId)?.name || '蛋'}`}
              </span>
            ))}
          </div>
        )}

        <button
          className="btn btn-primary btn-lg exp-dispatch-btn"
          disabled={!canDispatch}
          onClick={handleDispatch}
        >
          {activeCount >= MAX_EXPEDITIONS ? '探险队伍已满' : selectedPetIds.size < MIN_TEAM_SIZE ? `还需选择${MIN_TEAM_SIZE - selectedPetIds.size}只宠物` : `🚀 出发！${selectedDuration}小时后归来`}
        </button>
      </div>

      <div className="exp-section">
        <div className="exp-section-title">📜 探险记录</div>
        {expeditions.length === 0 ? (
          <div className="exp-empty">还没有探险记录</div>
        ) : (
          <div className="exp-log-list">
            {[...expeditions].reverse().map((exp, ri) => {
              const idx = expeditions.length - 1 - ri;
              const elapsed = now - exp.startTime;
              const done = elapsed >= exp.duration;
              return (
                <ExpeditionCard
                  key={idx}
                  exp={exp}
                  idx={idx}
                  done={done}
                  remaining={exp.duration - elapsed}
                  onClaim={onClaim}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function ExpeditionCard({ exp, idx, done, remaining, onClaim }: {
  exp: Expedition;
  idx: number;
  done: boolean;
  remaining: number;
  onClaim: (idx: number) => void;
}) {
  return (
    <div className={`exp-card ${done && !exp.claimed ? 'exp-card-done' : ''} ${exp.claimed ? 'exp-card-claimed' : ''}`}>
      <div className="exp-card-header">
        <span className="exp-card-pets">
          {exp.petIds.length}只宠物 · {EXPEDITION_DURATIONS.find(d => d.hours === exp.duration / 3600000)?.label || `${exp.duration / 3600000}h`}
        </span>
        {exp.claimed ? (
          <span className="exp-card-status exp-status-claimed">已领取</span>
        ) : done ? (
          <span className="exp-card-status exp-status-done">可领取</span>
        ) : (
          <span className="exp-card-status exp-status-active">{formatRemaining(remaining)}</span>
        )}
      </div>
      {!exp.claimed && (
        <div className="exp-card-progress">
          <div
            className="exp-card-bar"
            style={{ width: `${Math.min(100, ((Date.now() - exp.startTime) / exp.duration) * 100)}%` }}
          />
        </div>
      )}
      <div className="exp-card-rewards">
        {exp.rewards.map((r, i) => (
          <span key={i} className="exp-reward-tag">
            {r.type === 'gold' ? `💰 ${r.amount}` : `🥚 ${EGG_TYPES.find(e => e.id === r.eggId)?.name || '蛋'}`}
          </span>
        ))}
      </div>
      {done && !exp.claimed && (
        <button className="btn btn-gold exp-claim-btn" onClick={() => onClaim(idx)}>
          🎁 领取奖励
        </button>
      )}
    </div>
  );
}
