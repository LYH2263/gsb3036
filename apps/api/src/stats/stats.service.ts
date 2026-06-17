import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: string, timezone = 'UTC') {
    const now = new Date();
    const todayStart = this.getStartOfDay(now, timezone);
    const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

    const [todayReviewCount, todayNewWords, vocabularyTotal, totalReviews, grammarStats] =
      await Promise.all([
        this.prisma.userWordReviewEvent.count({
          where: {
            userId,
            reviewedAt: {
              gte: todayStart,
              lt: tomorrowStart
            }
          }
        }),
        this.prisma.userWordProgress.count({
          where: {
            userId,
            createdAt: {
              gte: todayStart,
              lt: tomorrowStart
            }
          }
        }),
        this.prisma.userWordProgress.count({
          where: {
            userId
          }
        }),
        this.prisma.userWordReviewEvent.count({
          where: {
            userId
          }
        }),
        this.prisma.grammarAttempt.aggregate({
          where: {
            userId
          },
          _count: {
            id: true
          },
          _sum: {
            correctCount: true,
            totalQuestions: true
          }
        })
      ]);

    const grammarAttempts = grammarStats._count.id;
    const totalCorrect = grammarStats._sum.correctCount ?? 0;
    const totalQuestions = grammarStats._sum.totalQuestions ?? 0;
    const grammarCorrectRate =
      totalQuestions > 0 ? Number(((totalCorrect / totalQuestions) * 100).toFixed(2)) : 0;

    const streakDays = await this.computeStreakDays(userId, timezone);

    const achievements = [
      {
        code: 'WORDS_20',
        title: '词汇积累 20',
        description: '累计加入 20 个单词',
        unlocked: vocabularyTotal >= 20
      },
      {
        code: 'STREAK_3',
        title: '连续学习 3 天',
        description: '连续学习达到 3 天',
        unlocked: streakDays >= 3
      },
      {
        code: 'GRAMMAR_10',
        title: '语法训练 10 次',
        description: '累计完成 10 次语法练习',
        unlocked: grammarAttempts >= 10
      }
    ]
      .filter((item) => item.unlocked)
      .map(({ unlocked: _unused, ...rest }) => rest);

    return {
      todayReviewCount,
      todayNewWords,
      vocabularyTotal,
      totalReviews,
      grammarAttempts,
      grammarCorrectRate,
      streakDays,
      achievements
    };
  }

  async getStreakOverview(userId: string, timezone: string) {
    const checkedInDates = await this.getCheckedInDates(userId, timezone);
    const todayKey = this.getDateKey(new Date(), timezone);

    let currentStreak = 0;
    let lastCheckInDate: string | null = null;

    const sortedDates = Array.from(checkedInDates).sort().reverse();
    if (sortedDates.length > 0) {
      lastCheckInDate = sortedDates[0];
    }

    let cursor = new Date(this.getStartOfDay(new Date(), timezone));
    while (true) {
      const key = this.getDateKey(cursor, timezone);
      if (!checkedInDates.has(key)) {
        break;
      }
      currentStreak += 1;
      cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    }

    const last7Days: Array<{ date: string; checkedIn: boolean }> = [];
    const todayStart = this.getStartOfDay(new Date(), timezone);
    for (let i = 6; i >= 0; i -= 1) {
      const dayDate = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = this.getDateKey(dayDate, timezone);
      last7Days.push({
        date: dateKey,
        checkedIn: checkedInDates.has(dateKey)
      });
    }

    return {
      currentStreak,
      last7Days,
      lastCheckInDate
    };
  }

  private async getCheckedInDates(userId: string, timezone: string): Promise<Set<string>> {
    const [reviewEvents, attempts] = await Promise.all([
      this.prisma.userWordReviewEvent.findMany({
        where: { userId },
        select: { reviewedAt: true },
        orderBy: { reviewedAt: 'desc' },
        take: 180
      }),
      this.prisma.grammarAttempt.findMany({
        where: { userId },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 180
      })
    ]);

    const daySet = new Set<string>();

    reviewEvents.forEach((item) => {
      daySet.add(this.getDateKey(item.reviewedAt, timezone));
    });
    attempts.forEach((item) => {
      daySet.add(this.getDateKey(item.createdAt, timezone));
    });

    return daySet;
  }

  private async computeStreakDays(userId: string, timezone: string): Promise<number> {
    const overview = await this.getStreakOverview(userId, timezone);
    return overview.currentStreak;
  }

  private getDateKey(date: Date, timezone: string): string {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
      const parts = formatter.formatToParts(date);
      const year = parts.find((p) => p.type === 'year')?.value ?? '0000';
      const month = parts.find((p) => p.type === 'month')?.value ?? '00';
      const day = parts.find((p) => p.type === 'day')?.value ?? '00';
      return `${year}-${month}-${day}`;
    } catch {
      return date.toISOString().slice(0, 10);
    }
  }

  private getStartOfDay(date: Date, timezone: string): Date {
    try {
      const dateKey = this.getDateKey(date, timezone);
      const [year, month, day] = dateKey.split('-').map(Number);

      const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

      const tzFormatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });

      const parts = tzFormatter.formatToParts(utcDate);
      const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '00');
      const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '00');
      const second = Number(parts.find((p) => p.type === 'second')?.value ?? '00');

      const offsetMs = (hour * 60 + minute) * 60 * 1000 + second * 1000;

      return new Date(utcDate.getTime() - offsetMs);
    } catch {
      const d = new Date(date);
      d.setUTCHours(0, 0, 0, 0);
      return d;
    }
  }
}
