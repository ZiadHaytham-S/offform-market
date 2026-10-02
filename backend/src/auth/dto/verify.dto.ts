import { IsEmail, IsString, Matches, MaxLength } from 'class-validator';
export class ResendCodeDto {
  @IsEmail() @MaxLength(254) email!: string;
}
export class VerifyCodeDto extends ResendCodeDto {
  @IsString() @Matches(/^\d{6}$/) code!: string;
}
