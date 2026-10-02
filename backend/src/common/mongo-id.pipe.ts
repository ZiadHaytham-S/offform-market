import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
@Injectable()
export class MongoIdPipe implements PipeTransform<string> {
  transform(value: string) {
    if (!/^[a-fA-F0-9]{24}$/.test(value))
      throw new BadRequestException('Invalid identifier.');
    return value;
  }
}
