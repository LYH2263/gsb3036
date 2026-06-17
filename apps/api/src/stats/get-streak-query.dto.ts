import { IsOptional, IsString, Matches } from 'class-validator';

export class GetStreakQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?$/, {
    message: '时区参数格式无效，请使用 IANA 时区格式，例如 Asia/Shanghai'
  })
  timezone?: string;
}
