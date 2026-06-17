'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, FileText, Flame, Percent, RefreshCw, BookOpen, Trophy } from 'lucide-react';

import type { StatsOverviewDto, StreakDto } from '@lexigram/shared';

import { AppShell } from '../../components/app-shell';
import { apiRequest } from '../../lib/api';
import { formatPercent } from '../../lib/helpers';
import { useRequireAuth } from '../../lib/auth';
import { useStreak } from '../../lib/use-streak';

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  return `周${WEEKDAY_LABELS[d.getUTCDay()]}`;
}

function formatShortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

export default function ProgressPage() {
  const { ready } = useRequireAuth();

  const statsQuery = useQuery({
    queryKey: ['stats-overview'],
    queryFn: () => apiRequest<StatsOverviewDto>('/stats/overview'),
    enabled: ready
  });

  const streakQuery = useStreak(ready);

  const stats = statsQuery.data;
  const streak = streakQuery.data;

  return (
    <AppShell title="进度与成就">
      <div className="space-y-5" data-testid="progress-page">
        {statsQuery.isLoading ? (
          <div className="status-neutral" data-testid="progress-loading">
            加载中...
          </div>
        ) : null}

        {stats ? (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="progress-stats">
              <div className="card card-hover bg-white/95" data-testid="progress-card-vocabulary-total">
                <p className="stat-label">
                  <BookOpen className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  累计加入词汇
                </p>
                <p className="stat-value">{stats.vocabularyTotal}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-total-reviews">
                <p className="stat-label">
                  <RefreshCw className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  累计词汇复习
                </p>
                <p className="stat-value">{stats.totalReviews}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-grammar-rate">
                <p className="stat-label">
                  <Percent className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  语法练习正确率
                </p>
                <p className="stat-value">{formatPercent(stats.grammarCorrectRate)}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-grammar-attempts">
                <p className="stat-label">
                  <FileText className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  语法练习次数
                </p>
                <p className="stat-value">{stats.grammarAttempts}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-streak">
                <p className="stat-label">
                  <Flame className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  连续学习
                </p>
                <p className="stat-value">{stats.streakDays} 天</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-today">
                <p className="stat-label">
                  <CalendarDays className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  今日复习 / 新增
                </p>
                <p className="stat-value">
                  {stats.todayReviewCount} / {stats.todayNewWords}
                </p>
              </div>
            </section>

            <section className="card space-y-4 bg-white/95" data-testid="progress-streak">
              <h2 className="section-title">
                <Flame className="h-4 w-4 text-brand-600" aria-hidden="true" />
                连续打卡
              </h2>
              {streak ? (
                <div className="space-y-3">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tracking-tight text-slate-900" data-testid="streak-count">
                      {streak.streakDays}
                    </span>
                    <span className="text-sm text-slate-500">天连续学习</span>
                  </div>
                  <div className="flex items-end gap-2" data-testid="streak-dots">
                    {streak.days.map((day) => (
                      <div key={day.date} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-slate-400">{formatDayLabel(day.date)}</span>
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                            day.checkedIn
                              ? 'bg-brand-500 text-white'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                          data-testid={`streak-dot-${day.date}`}
                          aria-label={`${formatShortDate(day.date)} ${day.checkedIn ? '已打卡' : '未打卡'}`}
                        >
                          {day.checkedIn ? '✓' : ''}
                        </span>
                        <span className="text-[10px] text-slate-400">{formatShortDate(day.date)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="status-neutral" data-testid="streak-loading">
                  加载中...
                </div>
              )}
            </section>

            <section className="card space-y-3 bg-white/95" data-testid="progress-achievements">
              <h2 className="section-title">
                <Trophy className="h-4 w-4 text-brand-600" aria-hidden="true" />
                已解锁成就
              </h2>
              {stats.achievements.length === 0 ? (
                <p className="status-neutral mt-1" data-testid="progress-achievements-empty">
                  暂未解锁成就，继续学习即可解锁。
                </p>
              ) : (
                <ul className="space-y-2" data-testid="progress-achievements-list">
                  {stats.achievements.map((item) => (
                    <li
                      key={item.code}
                      className="rounded-[var(--radius-control)] border border-slate-200 bg-slate-50/60 p-3"
                      data-testid={`achievement-${item.code}`}
                    >
                      <p className="font-medium">{item.title}</p>
                      <p className="text-sm text-slate-600">{item.description}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
