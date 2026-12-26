import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { from, mergeMap, Observable } from 'rxjs';
import { Repository } from 'typeorm';
import { RecordAccessService } from '../records/record-access.service';
import { RecordType } from '../records/record-type';
import { ActivityLog } from './activity-log.entity';
import { describeRoute } from './activity-route';

const LABELS = [
  'policyNumber', 'claimNumber', 'saleCode', 'quotationNumber', 'settlementNumber', 'commissionCode', 'movementCode', 'contractNumber',
  'fileName', 'title', 'fullName', 'name', 'organizationName',
];
const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value);

/** Registra cada escritura que terminó bien. Si el registro falla, la operación sigue. */
@Injectable()
export class ActivityInterceptor implements NestInterceptor {
  constructor(
    @InjectRepository(ActivityLog) private readonly logs: Repository<ActivityLog>,
    private readonly access: RecordAccessService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const activity = describeRoute(request.method, String(request.route?.path).replace(/^\/api/, ''));
    if (!activity || String(request.body?.dryRun) === 'true') return next.handle();

    // Antes de ejecutar: después de borrarlo ya no se sabe cómo se llamaba.
    const id = request.params?.id;
    return from(this.labelOf(activity.entity, id)).pipe(
      mergeMap(label => next.handle().pipe(
        mergeMap(async response => {
          await this.save(activity, request.user ?? response, id, label, response);
          return response;
        }),
      )),
    );
  }

  private async save(activity: { action: string; entity: string }, user: any, id: string | undefined, label: string | null, response: any) {
    try {
      if (!isUuid(user?.id)) return;
      const key = LABELS.find(name => typeof response?.[name] === 'string');
      const recordId = id ?? response?.id;
      await this.logs.insert({
        ...activity,
        userId: user.id,
        userName: user.fullName || user.email,
        recordId: isUuid(recordId) ? recordId : null,
        label: label ?? (activity.action === 'LOGIN' || !key ? null : response[key]),
      });
    } catch (error) {
      console.error('[ACTIVITY]', error);
    }
  }

  private async labelOf(entity: string, id?: string): Promise<string | null> {
    if (!isUuid(id) || !(entity in RecordType)) return null;
    return this.access.labelOf(entity as RecordType, id).catch(() => null);
  }
}
