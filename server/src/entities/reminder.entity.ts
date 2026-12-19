import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type ReminderType = 'appointment' | 'class' | 'membership' | 'birthday' | 'lapsed';

/** Отметка «напоминание отправлено», чтобы не написать клиенту дважды */
@Entity('reminder_logs')
@Index(['businessId', 'type', 'refKey'])
export class ReminderLog {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column({ type: 'varchar' })
  type: ReminderType;

  /** Ключ события: id записи / брони / абонемента, для дней рождения и «давно не были» — clientId:дата */
  @Column()
  refKey: string;

  @Column()
  clientId: number;

  /** viber | telegram | whatsapp | sms | copy */
  @Column({ type: 'varchar', default: 'copy' })
  channel: string;

  @Column({ type: 'integer', nullable: true })
  staffId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
