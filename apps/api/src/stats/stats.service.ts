import { Injectable } from '@nestjs/common';

import { StreakDto } from '@lexigram/shared';

import { PrismaService } from '../prisma/prisma.service';

function isValidIanaTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function toDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  return `${year}-${month}-${day}`;
}

function getStartOfDay(dateKey: string, timeZone: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

  const offsetParts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    timeZoneName: 'shortOffset'
  }).formatToParts(utcDate);
  const offsetStr = offsetParts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';

  const match = offsetStr.match(/GMT([+-]?)(\d+)(?::(\d+))?/);
  if (!match) {
    return utcDate;
  }

  const sign = match[1] === '-' ? -1 : 1;
  const offsetHours = Number(match[2]);
  const offsetMinutes = match[3] ? Number(match[3]) : 0;
  const offsetMs = sign * (offsetHours * 60 + offsetMinutes) * 60 * 1000;

  return new Date(utcDate.getTime() - offsetMs);
}

function addDays(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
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

  async getStreak(userId: string, timeZone: string): Promise<StreakDto> {
    if (!isValidIanaTimeZone(timeZone)) {
      throw new Error('无效的时区');
    }

    const todayKey = toDateKey(new Date(), timeZone);
    const thirtyDaysAgoKey = addDays(todayKey, -30);
    const rangeStart = getStartOfDay(thirtyDaysAgoKey, timeZone);
    const tomorrowKey = addDays(todayKey, 1);
    const rangeEnd = getStartOfDay(tomorrowKey, timeZone);

    const [reviewEvents, grammarAttempts] = await Promise.all([
      this.prisma.userWordReviewEvent.findMany({
        where: {
          userId,
          reviewedAt: {
            gte: rangeStart,
            lt: rangeEnd
          }
        },
        select: { reviewedAt: true }
      }),
      this.prisma.grammarAttempt.findMany({
        where: {
          userId,
          createdAt: {
            gte: rangeStart,
            lt: rangeEnd
          }
        },
        select: { createdAt: true }
      })
    ]);

    const checkedInDays = new Set<string>();

    reviewEvents.forEach((item) => {
      checkedInDays.add(toDateKey(item.reviewedAt, timeZone));
    });
    grammarAttempts.forEach((item) => {
      checkedInDays.add(toDateKey(item.createdAt, timeZone));
    });

    let currentStreak = 0;
    let cursor = todayKey;

    while (checkedInDays.has(cursor)) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    }

    const last7Days: Array<{ date: string; checkedIn: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const dateKey = addDays(todayKey, -i);
      last7Days.push({
        date: dateKey,
        checkedIn: checkedInDays.has(dateKey)
      });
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
