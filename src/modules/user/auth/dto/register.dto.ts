import { Transform } from "class-transformer";
import { IsEmail, IsString, Matches, MaxLength, MinLength } from "class-validator";
import { REGEX_NO_SPEC_SIGNS, REGEX_PASSWORD } from "@constants/regex.constants.js";

export class RegisterDto {
  /**
   * Unique user name: letters and digits only
   * @example "john"
   */
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  @Matches(REGEX_NO_SPEC_SIGNS)
  name: string;

  /**
   * Unique email, stored trimmed and lowercased
   * @example "john@example.com"
   */
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  /**
   * 8-24 latin letters and digits, with at least one uppercase, one lowercase and one digit
   * @example "Secret123"
   */
  @IsString()
  @Matches(REGEX_PASSWORD)
  @MinLength(8)
  @MaxLength(24)
  password: string;
}
