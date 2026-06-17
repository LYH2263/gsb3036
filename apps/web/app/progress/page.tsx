'use client';

import type { CheckInDayDto, StatsOverviewDto, StreakOverviewDto } from '@lexigram/shared';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, FileText, Flame, Percent, RefreshCw, BookOpen, Trophy } from 'lucide-react';
import { useMemo } from 'react';

import { AppShell } from '../../components/app-shell';
import { apiRequest } from '../../lib/api';
import { formatPercent } from '../../lib/helpers';
import { useRequireAuth } from '../../lib/auth';

function getLocalTimeZone(): string {
  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return 'UTC';
    }
  }
  return 'UTC';
}

function formatWeekday(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return weekdays[date.getUTCDay()];
}

export default function ProgressPage() {
  const { ready } = useRequireAuth();

  const timeZone = useMemo(() => getLocalTimeZone(), []);

  const statsQuery = useQuery({
    queryKey: ['stats-overview'],
    queryFn: () => apiRequest<StatsOverviewDto>('/stats/overview'),
    enabled: ready
  });

  const streakQuery = useQuery({
    queryKey: ['stats-streak', timeZone],
    queryFn: () =>
      apiRequest<StreakOverviewDto>(`/stats/streak?timeZone=${encodeURIComponent(timeZone)}`),
    enabled: ready
  });

  const stats = statsQuery.data;
  const streak = streakQuery.data;

  const last7Days: CheckInDayDto[] = streak?.last7Days ?? [
    { date: '', checkedIn: false },
    { date: '', checkedIn: false },
    { date: '', checkedIn: false },
    { date: '', checkedIn: false },
    { date: '', checkedIn: false },
    { date: '', checkedIn: false },
    { date: '', checkedIn: false }
  ];

  const displayStreak = streak?.currentStreak ?? stats?.streakDays ?? 0;

  return (
    <AppShell title="进度与成就">
      <div className="space-y-5" data-testid="progress-page">
        {statsQuery.isLoading && streakQuery.isLoading ? (
          <div className="status-neutral" data-testid="progress-loading">
            加载中...
          </div>
        ) : null}

        {stats || streak ? (
          <>
            <section
              className="card bg-gradient-to-br from-orange-50 to-amber-50 border-amber-200"
              data-testid="progress-checkin-card"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="stat-label">
                    <Flame className="h-4 w-4 text-orange-500" aria-hidden="true" />
                    连续打卡
                  </p>
                  <p className="stat-value text-orange-600">
                    {displayStreak} <span className="text-base font-normal text-orange-500">天</span>
                  </p>
                </div>
                <div className="flex items-end gap-1.5" data-testid="checkin-dots">
                  {last7Days.map((day, index) => (
                    <div key={index} className="flex flex-col items-center gap-1">
                      <div
                        className={`h-8 w-8 rounded-full border-2 transition-all ${
                          day.checkedIn
                            ? 'border-orange-400 bg-orange-400'
                            : 'border-slate-300 bg-white'
                        } ${index === last7Days.length - 1 ? 'ring-2 ring-orange-200' : ''}`}
                        data-testid={`checkin-dot-${index}`}
                        aria-label={day.checkedIn ? '已打卡' : '未打卡'}
                      />
                      <span
                        className={`text-[10px] font-medium ${
                          index === last7Days.length - 1 ? 'text-orange-600' : 'text-slate-500'
                        }`}
                      >
                        {day.date ? formatWeekday(day.date) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-testid="progress-stats">
              <div className="card card-hover bg-white/95" data-testid="progress-card-vocabulary-total">
                <p className="stat-label">
                  <BookOpen className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  累计加入词汇
                </p>
                <p className="stat-value">{stats?.vocabularyTotal ?? 0}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-total-reviews">
                <p className="stat-label">
                  <RefreshCw className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  累计词汇复习
                </p>
                <p className="stat-value">{stats?.totalReviews ?? 0}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-grammar-rate">
                <p className="stat-label">
                  <Percent className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  语法练习正确率
                </p>
                <p className="stat-value">{formatPercent(stats?.grammarCorrectRate ?? 0)}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-grammar-attempts">
                <p className="stat-label">
                  <FileText className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  语法练习次数
                </p>
                <p className="stat-value">{stats?.grammarAttempts ?? 0}</p>
              </div>
              <div className="card card-hover bg-white/95" data-testid="progress-card-today">
                <p className="stat-label">
                  <CalendarDays className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  今日复习 / 新增
                </p>
                <p className="stat-value">
                  {stats?.todayReviewCount ?? 0} / {stats?.todayNewWords ?? 0}
                </p>
              </div>
            </section>

            {stats ? (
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
            ) : null}
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
