import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Client } from './client.entity';
import { User } from './user.entity';
import { CatalogItem } from './catalog.entity';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

/**
 * Запись клиента. Время хранится в локальном времени заведения:
 * date = "YYYY-MM-DD", start = минуты от полуночи. Так расписание не зависит от часовых поясов сервера.
 */
@Entity('appointments')
@Index(['businessId', 'date'])
export class Appointment {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column({ type: 'integer', nullable: true })
  clientId: number | null;

  @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'clientId' })
  client: Client | null;

  @Column()
  staffId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staffId' })
  staff: User;

  @Column({ type: 'integer', nullable: true })
  serviceId: number | null;

  @ManyToOne(() => CatalogItem, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'serviceId' })
  service: CatalogItem | null;

  @Column()
  date: string;

  @Column({ type: 'integer' })
  start: number;

  @Column({ type: 'integer' })
  duration: number;

  @Column({ type: 'integer', default: 0 })
  price: number;

  @Column({ type: 'varchar', default: 'confirmed' })
  status: AppointmentStatus;

  /** admin | online */
  @Column({ type: 'varchar', default: 'admin' })
  source: string;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @Column({ type: 'integer', nullable: true })
  orderId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
