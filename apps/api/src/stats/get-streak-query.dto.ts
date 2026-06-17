import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class GetStreakQueryDto {
  @IsNotEmpty({ message: '时区参数不能为空' })
  @IsString({ message: '时区参数格式不正确' })
  @MaxLength(64, { message: '时区参数长度不能超过 64' })
  timezone!: string;
}
