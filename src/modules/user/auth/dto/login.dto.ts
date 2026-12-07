import { IsString, MaxLength, MinLength } from "class-validator";

export class LoginDto {
  /**
   * User name or email
   * @example "john@example.com"
   */
  @IsString()
  @MinLength(2)
  identifier: string;

  /** @example "Secret123" */
  @IsString()
  @MinLength(8)
  @MaxLength(24)
  password: string;
}
