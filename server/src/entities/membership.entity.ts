import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Client } from './client.entity';

/**
 * Абонемент клиента. Создаётся при оплате чека с позицией вида membership.
 * Даты — локальные даты заведения (YYYY-MM-DD), включительно.
 */
@Entity('client_memberships')
@Index(['businessId', 'clientId'])
export class ClientMembership {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column()
  clientId: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'clientId' })
  client: Client;

  /** Позиция каталога, по которой продан */
  @Column({ type: 'integer', nullable: true })
  itemId: number | null;

  /** Название на момент продажи */
  @Column()
  name: string;

  @Column({ type: 'integer', default: 0 })
  price: number;

  @Column()
  startDate: string;

  @Column()
  endDate: string;

  /** null — безлимит */
  @Column({ type: 'integer', nullable: true })
  visitsTotal: number | null;

  @Column({ type: 'integer', default: 0 })
  visitsUsed: number;

  @Column({ type: 'integer', default: 0 })
  freezeDaysLeft: number;

  @Column({ type: 'varchar', nullable: true })
  frozenFrom: string | null;

  @Column({ type: 'varchar', nullable: true })
  frozenUntil: string | null;

  @Column({ default: false })
  cancelled: boolean;

  @Column({ type: 'integer', nullable: true })
  orderId: number | null;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @CreateDateColumn()
  createdAt: Date;
}

/** Посещение (отметка на входе) */
@Entity('visits')
@Index(['businessId', 'date'])
export class Visit {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Index()
  @Column()
  clientId: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'clientId' })
  client: Client;

  @Column({ type: 'integer', nullable: true })
  membershipId: number | null;

  @ManyToOne(() => ClientMembership, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'membershipId' })
  membership: ClientMembership | null;

  /** Локальная дата и время отметки */
  @Column()
  date: string;

  @Column({ type: 'integer' })
  minutes: number;

  /** Кто отметил */
  @Column({ type: 'integer', nullable: true })
  staffId: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
