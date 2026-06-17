import { Injectable } from '@nestjs/common';

import type { CheckInDayDto, StreakOverviewDto } from '@lexigram/shared';

import { PrismaService } from '../prisma/prisma.service';

function getDateKeyInTimezone(date: Date, timeZone: string): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(date);
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: string) {
    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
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

    const streakDays = await this.computeStreakDays(userId, todayStart);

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

  async getStreakOverview(userId: string, timeZone: string): Promise<StreakOverviewDto> {
    const now = new Date();
    const todayKey = getDateKeyInTimezone(now, timeZone);

    const last7Days: CheckInDayDto[] = [];
    for (let i = 6; i >= 0; i--) {
      const dateKey = addDaysToDateKey(todayKey, -i);
      last7Days.push({ date: dateKey, checkedIn: false });
    }

    const rangeStartKey = addDaysToDateKey(todayKey, -45);
    const rangeStart = new Date(`${rangeStartKey}T00:00:00Z`);

    const checkInSet = new Set<string>();

    const [reviewEvents, grammarAttempts] = await Promise.all([
      this.prisma.userWordReviewEvent.findMany({
        where: {
          userId,
          reviewedAt: { gte: rangeStart }
        },
        select: { reviewedAt: true }
      }),
      this.prisma.grammarAttempt.findMany({
        where: {
          userId,
          createdAt: { gte: rangeStart }
        },
        select: { createdAt: true }
      })
    ]);

    reviewEvents.forEach((item) => {
      const key = getDateKeyInTimezone(item.reviewedAt, timeZone);
      checkInSet.add(key);
    });

    grammarAttempts.forEach((item) => {
      const key = getDateKeyInTimezone(item.createdAt, timeZone);
      checkInSet.add(key);
    });

    last7Days.forEach((day) => {
      day.checkedIn = checkInSet.has(day.date);
    });

    let currentStreak = 0;
    let cursorKey = todayKey;

    while (checkInSet.has(cursorKey)) {
      currentStreak += 1;
      cursorKey = addDaysToDateKey(cursorKey, -1);
    }

    return {
      currentStreak,
      last7Days
    };
  }

  private async computeStreakDays(userId: string, todayStart: Date): Promise<number> {
    const [reviewEvents, attempts, addedWords] = await Promise.all([
      this.prisma.userWordReviewEvent.findMany({
        where: { userId },
        select: { reviewedAt: true },
        orderBy: { reviewedAt: 'desc' },
        take: 90
      }),
      this.prisma.grammarAttempt.findMany({
        where: { userId },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 90
      }),
      this.prisma.userWordProgress.findMany({
        where: { userId },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 90
      })
    ]);

    const daySet = new Set<string>();
    const toDayKey = (date: Date) => {
      const d = new Date(date);
      d.setHours(0, 0, 0, 0);
      return d.toISOString().slice(0, 10);
    };

    reviewEvents.forEach((item) => daySet.add(toDayKey(item.reviewedAt)));
    attempts.forEach((item) => daySet.add(toDayKey(item.createdAt)));
    addedWords.forEach((item) => daySet.add(toDayKey(item.createdAt)));

    let streak = 0;
    let cursor = new Date(todayStart);

    while (true) {
      const key = cursor.toISOString().slice(0, 10);
      if (!daySet.has(key)) {
        break;
      }
      streak += 1;
      cursor = new Date(cursor.getTime() - 24 * 60 * 60 * 1000);
    }

    return streak;
  }
}
