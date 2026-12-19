import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.entity';

/**
 * Журнал действий. Только добавление: API для изменения или удаления записей нет.
 * action — код события (order.refund, membership.cancel…), details — данные для человекочитаемого текста.
 */
@Entity('audit_logs')
@Index(['businessId', 'local'])
export class AuditLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column({ type: 'integer', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @Column()
  action: string;

  @Column({ type: 'varchar', nullable: true })
  entity: string | null;

  @Column({ type: 'integer', nullable: true })
  entityId: number | null;

  @Column({ type: 'simple-json', nullable: true })
  details: Record<string, any> | null;

  /** Действие, за которым стоит следить владельцу: возвраты, удаления, ручные скидки, расхождения */
  @Column({ default: false })
  important: boolean;

  /** Локальное время заведения YYYY-MM-DDTHH:mm:ss */
  @Column()
  local: string;

  @CreateDateColumn()
  createdAt: Date;
}
