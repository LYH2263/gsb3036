'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarDays, FileText, Flame, Percent, RefreshCw, BookOpen, Trophy } from 'lucide-react';
import type { StreakOverviewDto, StatsOverviewDto } from '@lexigram/shared';

import { AppShell } from '../../components/app-shell';
import { apiRequest } from '../../lib/api';
import { formatPercent } from '../../lib/helpers';
import { useRequireAuth } from '../../lib/auth';

function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
}

function getWeekdayLabel(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekdays[date.getDay()];
}

function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  return `${parts[1]}/${parts[2]}`;
}

export default function ProgressPage() {
  const { ready } = useRequireAuth();
  const timezone = getUserTimezone();

  const statsQuery = useQuery({
    queryKey: ['stats', 'overview', timezone],
    queryFn: () =>
      apiRequest<StatsOverviewDto>(`/stats/overview?timezone=${encodeURIComponent(timezone)}`),
    enabled: ready
  });

  const streakQuery = useQuery({
    queryKey: ['stats', 'streak', timezone],
    queryFn: () =>
      apiRequest<StreakOverviewDto>(`/stats/streak?timezone=${encodeURIComponent(timezone)}`),
    enabled: ready
  });

  const stats = statsQuery.data;
  const streak = streakQuery.data;

  return (
    <AppShell title="进度与成就">
      <div className="space-y-5" data-testid="progress-page">
        {(statsQuery.isLoading || streakQuery.isLoading) ? (
          <div className="status-neutral" data-testid="progress-loading">
            加载中...
          </div>
        ) : null}

        {streak ? (
          <section className="card bg-white/95 space-y-4" data-testid="progress-streak-section">
            <div className="flex items-center justify-between">
              <h2 className="section-title mb-0">
                <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
                连续打卡
              </h2>
              <div className="text-right">
                <p className="text-2xl font-bold text-orange-500" data-testid="streak-count">
                  {streak.currentStreak}
                </p>
                <p className="text-xs text-slate-500">连续天数</p>
              </div>
            </div>

            <div className="flex justify-between items-end gap-1 sm:gap-2" data-testid="streak-dots">
              {streak.last7Days.map((day, index) => (
                <div
                  key={day.date}
                  className="flex flex-col items-center gap-1.5 flex-1"
                  data-testid={`streak-day-${index}`}
                >
                  <p className="text-xs text-slate-500">{getWeekdayLabel(day.date)}</p>
                  <div
                    className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-colors ${
                      day.checkedIn
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                    data-testid={`streak-dot-${index}`}
                    aria-label={day.checkedIn ? '已打卡' : '未打卡'}
                  >
                    {day.checkedIn ? (
                      <Flame className="h-4 w-4 sm:h-5 sm:w-5" />
                    ) : (
                      <span className="text-xs">{formatShortDate(day.date).slice(3)}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{formatShortDate(day.date)}</p>
                </div>
              ))}
            </div>

            {streak.lastCheckInDate ? (
              <p className="text-xs text-slate-500 text-center">
                上次打卡：{streak.lastCheckInDate}
              </p>
            ) : null}
          </section>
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
