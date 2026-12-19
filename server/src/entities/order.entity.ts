import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Client } from './client.entity';
import { User } from './user.entity';

export type OrderStatus = 'new' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';
export type PaymentMethod = 'cash' | 'card' | 'transfer';
/** sale — обычная продажа, dine_in — в зале, takeaway — с собой */
export type OrderType = 'sale' | 'dine_in' | 'takeaway';

/** Заказ / чек. Все суммы в копейках. */
@Entity('orders')
@Index(['businessId', 'localDate'])
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  /** Номер заказа внутри заведения */
  @Column({ type: 'integer' })
  number: number;

  @Column({ type: 'integer', nullable: true })
  clientId: number | null;

  @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'clientId' })
  client: Client | null;

  /** Кто оформил / обслужил */
  @Column({ type: 'integer', nullable: true })
  staffId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'staffId' })
  staff: User | null;

  @Column({ type: 'integer', nullable: true })
  appointmentId: number | null;

  @Column({ type: 'varchar', default: 'sale' })
  type: OrderType;

  /** Номер стола для заказов в зале */
  @Column({ type: 'varchar', nullable: true })
  table: string | null;

  @Column({ type: 'varchar', default: 'new' })
  status: OrderStatus;

  @Column({ type: 'varchar', default: 'unpaid' })
  paymentStatus: PaymentStatus;

  @Column({ type: 'varchar', nullable: true })
  paymentMethod: PaymentMethod | null;

  @Column({ type: 'integer', default: 0 })
  subtotal: number;

  /** Скидка в копейках */
  @Column({ type: 'integer', default: 0 })
  discount: number;

  @Column({ type: 'integer', default: 0 })
  bonusUsed: number;

  @Column({ type: 'integer', default: 0 })
  bonusEarned: number;

  @Column({ type: 'integer', default: 0 })
  total: number;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  /** Локальная дата заведения (YYYY-MM-DD) — для отчётов */
  @Column()
  localDate: string;

  @OneToMany(() => OrderItem, (i) => i.order, { cascade: true })
  items: OrderItem[];

  @CreateDateColumn()
  createdAt: Date;

  /** Время оплаты в локальном времени заведения: YYYY-MM-DDTHH:mm:ss */
  @Column({ type: 'varchar', nullable: true })
  paidAt: string | null;
}

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  orderId: number;

  @ManyToOne(() => Order, (o) => o.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Order;

  @Column({ type: 'integer', nullable: true })
  itemId: number | null;

  @Column()
  name: string;

  @Column({ type: 'varchar', default: 'product' })
  kind: string;

  @Column({ type: 'integer' })
  price: number;

  /** Себестоимость единицы на момент продажи — для расчёта прибыли */
  @Column({ type: 'integer', default: 0 })
  cost: number;

  @Column({ type: 'integer', default: 1 })
  qty: number;

  /** Мастер, выполнивший услугу (для расчёта процента) */
  @Column({ type: 'integer', nullable: true })
  staffId: number | null;
}
