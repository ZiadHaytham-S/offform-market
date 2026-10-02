import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { mongo, Error as MongooseError } from 'mongoose';
@Catch(mongo.MongoServerError, MongooseError.ValidationError)
export class DatabaseErrorsFilter implements ExceptionFilter {
  catch(
    error: mongo.MongoServerError | MongooseError.ValidationError,
    host: ArgumentsHost,
  ) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof MongooseError.ValidationError) {
      response
        .status(400)
        .json({ statusCode: 400, message: 'One or more fields are invalid.' });
      return;
    }
    const conflict = error.code === 11000;
    response.status(conflict ? 409 : 500).json({
      statusCode: conflict ? 409 : 500,
      message: conflict
        ? 'This value already exists. Choose a different email or product slug.'
        : 'The request could not be saved. Please try again.',
    });
  }
}
