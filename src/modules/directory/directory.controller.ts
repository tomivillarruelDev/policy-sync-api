import { Controller, Get } from '@nestjs/common';
import { DataSource } from 'typeorm';

/** Teléfono y correo de todos los contactos, en una sola lista. */
@Controller('directory')
export class DirectoryController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  findAll() {
    return this.dataSource.query(`
      WITH contacts AS (
        SELECT c.id, 'CLIENT' AS kind, COALESCE(r.person_id, l.person_id) AS person_id,
          COALESCE(r.first_name || ' ' || r.last_name, l.organization_name) AS name
        FROM clients c LEFT JOIN real_people r ON r.id = c.real_person_id LEFT JOIN legal_people l ON l.id = c.legal_person_id
        WHERE c.deleted_at IS NULL
        UNION ALL
        SELECT a.id, 'AGENT', r.person_id, r.first_name || ' ' || r.last_name
        FROM agents a JOIN real_people r ON r.id = a.real_person_id WHERE a.deleted_at IS NULL
        UNION ALL
        SELECT i.id, 'INSURER', l.person_id, l.organization_name
        FROM insurers i JOIN legal_people l ON l.id = i.legal_person_id WHERE i.deleted_at IS NULL
      )
      SELECT id, kind, name,
        (SELECT number FROM phone_number p WHERE p.person_id = contacts.person_id AND p.deleted_at IS NULL ORDER BY created_at LIMIT 1) AS phone,
        (SELECT account FROM email e WHERE e.person_id = contacts.person_id AND e.deleted_at IS NULL ORDER BY created_at LIMIT 1) AS email
      FROM contacts ORDER BY lower(name), id`);
  }
}
