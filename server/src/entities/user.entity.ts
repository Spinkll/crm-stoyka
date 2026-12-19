import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { DayHours } from './business.entity';

export type Role = 'owner' | 'admin' | 'staff';

/** Сотрудник. Может иметь доступ в систему (email + пароль) или быть просто мастером в расписании. */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  businessId: number;

  @Column()
  name: string;

  @Column({ type: 'varchar', nullable: true, unique: true })
  email: string | null;

  @Column({ type: 'varchar', nullable: true, select: false })
  passwordHash: string | null;

  @Column({ type: 'varchar', default: 'staff' })
  role: Role;

  /** Должность: «Барбер», «Бариста», «Массажист» */
  @Column({ type: 'varchar', nullable: true })
  position: string | null;

  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  /** Цвет в расписании */
  @Column({ default: '#4C8BF5' })
  color: string;

  /** Процент сотрудника с услуг */
  @Column({ type: 'integer', default: 0 })
  commissionPercent: number;

  /** Показывать в расписании и онлайн-записи */
  @Column({ default: false })
  bookable: boolean;

  @Column({ default: true })
  active: boolean;

  /** Личный график по дням недели (0 = понедельник). null — как у заведения. */
  @Column({ type: 'simple-json', nullable: true })
  schedule: DayHours[] | null;

  /** Выходные и отпуск на конкретные даты (YYYY-MM-DD) */
  @Column({ type: 'simple-json', nullable: true })
  daysOff: string[] | null;

  /** Какие услуги выполняет. Пустой список — все услуги. */
  @Column({ type: 'simple-json' })
  serviceIds: number[];

  @CreateDateColumn()
  createdAt: Date;
}
