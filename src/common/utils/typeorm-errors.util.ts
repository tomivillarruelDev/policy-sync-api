import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  HttpException,
} from '@nestjs/common';

export function handleDBErrors(error: any): never {
  // Si ya es una HttpException lanzada por la app, re-lanzar tal cual
  if (error instanceof HttpException) {
    throw error;
  }

  // Algunos errores de TypeORM vienen como QueryFailedError con info en driverError
  const pgErr = error?.driverError ?? error;
  const rawCode: any = pgErr?.code;
  const code: string | undefined =
    typeof rawCode === 'number' ? String(rawCode) : rawCode;
  const detail: string | undefined = pgErr?.detail;
  let constraint: string | undefined = pgErr?.constraint;
  const message: string | undefined = pgErr?.message ?? error?.message;
  const composed = `${message ?? ''} ${detail ?? ''}`.trim();

  // 23505: unique_violation
  if (
    code === '23505' ||
    /duplicate key value/i.test(composed) ||
    /violates unique constraint/i.test(composed) ||
    /llave duplicada/i.test(composed) ||
    /violaci[óo]n de restricci[óo]n [úu]nica/i.test(composed) ||
    /ya existe/i.test(composed)
  ) {
    // Mensajes por constraint conocidos con su targetField asociado al DTO exacto
    const constraintDefinitions: Record<string, { message: string; targetField?: string }> = {
      UQ_ident_person_type_number: {
        message: 'IDENTIFICATION_ALREADY_EXISTS',
        targetField: 'identificationValue',
      },
      UQ_ident_person_type_value: {
        message: 'IDENTIFICATION_ALREADY_EXISTS',
        targetField: 'identificationValue',
      },
      UQ_ident_type_value: {
        message: 'IDENTIFICATION_ALREADY_EXISTS',
        targetField: 'identificationValue',
      },
      UQ_person_email_account: {
        message: 'EMAIL_ALREADY_EXISTS',
        targetField: 'account',
      },
      UQ_branches_code: {
        message: 'CODE_ALREADY_EXISTS',
        targetField: 'code',
      },
      UQ_products_code: {
        message: 'CODE_ALREADY_EXISTS',
        targetField: 'code',
      },
      UQ_plans_code: {
        message: 'CODE_ALREADY_EXISTS',
        targetField: 'code',
      },
      UQ_insurers_code: {
        message: 'CODE_ALREADY_EXISTS',
        targetField: 'code',
      },
    };

    let response: any = {
      message: 'RECORD_ALREADY_EXISTS',
      code: '23505',
      constraint,
    };

    // Si no vino constraint, intentar extraerlo del message (inglés/español)
    if (!constraint && composed) {
      const c1 = composed.match(/constraint\s+"([^"]+)"/i);
      const c2 = composed.match(/restricci[óo]n\s+[úu]nica\s+"([^"]+)"/i);
      constraint = c1?.[1] ?? c2?.[1] ?? constraint;
      response.constraint = constraint;
    }

    // Si hay definición específica por constraint, úsala
    if (constraint && constraintDefinitions[constraint]) {
      const def = constraintDefinitions[constraint];
      response.message = def.message;
      response.targetField = def.targetField;
      throw new ConflictException(response);
    }

    // Parse genérico del detail (variantes EN/ES)
    const match = (detail ?? composed).match(
      /Key \((.+)\)=\((.+)\) (?:already exists\.?|ya existe\.?)/i,
    );

    if (match) {
      const keys = match[1].split(',').map((s) => s.trim());
      const vals = match[2].split(',').map((s) => s.trim());
      const fields = keys.reduce<Record<string, string>>((acc, k, i) => {
        acc[k] = vals[i] ?? '';
        return acc;
      }, {});

      const mainKey = keys[0];
      let msgKey = 'RECORD_ALREADY_EXISTS';
      if (mainKey === 'code' || mainKey.endsWith('_code') || mainKey.includes('code')) {
        msgKey = 'CODE_ALREADY_EXISTS';
      } else if (mainKey === 'account' || mainKey === 'email') {
        msgKey = 'EMAIL_ALREADY_EXISTS';
      } else if (mainKey === 'name' || mainKey.endsWith('_name')) {
        msgKey = 'NAME_ALREADY_EXISTS';
      }

      const targetField = mainKey.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

      response = {
        ...response,
        message: msgKey,
        fields,
        targetField,
      };
    }

    throw new ConflictException(response);
  }
  //todo: los errores deberian avisar el tipo de persona y el campo que falla exactamente
  // 23503: foreign_key_violation
  if (code === '23503' || /foreign key/i.test(composed)) {
    // Ejemplo de detail: "Key (person_id)=(...) is not present in table \"people\"."
    let response: any = {
      message: 'Violación de clave foránea',
      code: '23503',
    };
    const match = (detail ?? composed).match(
      /Key \((.+)\)=\((.+)\) (?:is not present in table|no est[áa] presente en la tabla)/i,
    );
    if (match) {
      response = {
        ...response,
        message: `Referencia inválida en el campo '${match[1]}'`,
        field: match[1],
        value: match[2],
      };
    }
    throw new BadRequestException(response);
  }

  // TypeORM: intento de UPDATE sin valores
  if (
    error?.name === 'UpdateValuesMissingError' ||
    /update values are not defined/i.test(message ?? '')
  ) {
    throw new BadRequestException({
      message:
        'There is not values to update. Verify that you are not sending empty objects or only with id in an update operation.',
      error: 'UpdateValuesMissingError',
    });
  }

  // Log diagnóstico para entender el formato real cuando no mapeamos el error
  try {
    const diag = {
      name: String(error?.name || ''),
      code: String(error?.driverError?.code ?? error?.code ?? ''),
      message: String(error?.driverError?.message ?? error?.message ?? ''),
      detail: String(error?.driverError?.detail ?? error?.detail ?? ''),
      constraint: String(error?.driverError?.constraint ?? error?.constraint ?? ''),
      table: String(error?.driverError?.table ?? error?.table ?? ''),
      schema: String(error?.driverError?.schema ?? error?.schema ?? ''),
    };

    console.error('[DB ERROR UNMAPPED]', diag);
  } catch {}
  throw new InternalServerErrorException('Unexpected database error');
}
