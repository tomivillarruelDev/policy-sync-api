export interface JwtPayload {
  id: string;
  email: string;
  /** Emisión, en segundos. La agrega la librería. */
  iat?: number;
}
