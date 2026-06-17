import { IsNotEmpty, IsString } from 'class-validator';

export class GetStreakQueryDto {
  @IsNotEmpty({ message: '时区不能为空' })
  @IsString({ message: '时区必须为字符串' })
  timezone!: string;
}
