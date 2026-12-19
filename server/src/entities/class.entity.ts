import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Client } from './client.entity';
import { User } from './user.entity';

/** Групповое занятие (одно конкретное — на дату и время). Серия связана общим seriesId. */
@Entity('class_sessions')
@Index(['businessId', 'date'])
export class ClassSession {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column()
  name: string;

  @Column({ type: 'integer', nullable: true })
  trainerId: number | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'trainerId' })
  trainer: User | null;

  @Column()
  date: string;

  @Column({ type: 'integer' })
  start: number;

  @Column({ type: 'integer', default: 60 })
  duration: number;

  @Column({ type: 'integer', default: 12 })
  capacity: number;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  @Column({ type: 'varchar', nullable: true })
  seriesId: string | null;

  @Column({ default: false })
  cancelled: boolean;

  @OneToMany(() => ClassBooking, (b) => b.session)
  bookings: ClassBooking[];

  @CreateDateColumn()
  createdAt: Date;
}

export type BookingStatus = 'booked' | 'attended' | 'no_show';

@Entity('class_bookings')
@Index(['sessionId', 'clientId'], { unique: true })
export class ClassBooking {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  businessId: number;

  @Column()
  sessionId: number;

  @ManyToOne(() => ClassSession, (s) => s.bookings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sessionId' })
  session: ClassSession;

  @Column()
  clientId: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'clientId' })
  client: Client;

  @Column({ type: 'varchar', default: 'booked' })
  status: BookingStatus;

  @CreateDateColumn()
  createdAt: Date;
}
