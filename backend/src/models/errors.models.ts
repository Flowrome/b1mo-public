export interface ErrorDetail {
  field: string;
  message: string;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error?: string;
  details?: ErrorDetail[];
}

export interface ValidationErrorResponse extends ApiError {
  statusCode: 400;
  message: string[];
  error: 'Bad Request';
  details: ErrorDetail[];
}
