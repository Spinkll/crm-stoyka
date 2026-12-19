import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type BusinessType = 'barbershop' | 'spa' | 'beauty' | 'cafe' | 'coffee' | 'gym' | 'other';

/** Рабочие часы по дням недели: индекс 0 = понедельник … 6 = воскресенье */
export interface DayHours {
  open: string; // "09:00"
  close: string; // "20:00"
  off: boolean;
}

export interface BusinessModules {
  /** Расписание и записи клиентов (барбершоп, спа) */
  schedule: boolean;
  /** Касса: продажа услуг и товаров */
  pos: boolean;
  /** Доска заказов для кухни/бара (кафе, кофейня) */
  kitchen: boolean;
  /** Бонусная программа */
  loyalty: boolean;
  /** Публичная страница онлайн-записи */
  onlineBooking: boolean;
  /** Абонементы и отметка посещений (спортзал, студии, пакеты процедур) */
  memberships?: boolean;
  /** Групповые занятия с записью и лимитом мест */
  classes?: boolean;
}

@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'varchar', default: 'other' })
  type: BusinessType;

  @Column({ default: 'UAH' })
  currency: string;

  /** Язык заведения: на нём создаётся стартовый каталог (ru | uk | en) */
  @Column({ type: 'varchar', default: 'uk' })
  locale: string;

  @Column({ default: 'Europe/Kyiv' })
  timezone: string;

  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', nullable: true })
  address: string | null;

  @Column({ type: 'simple-json' })
  workHours: DayHours[];

  @Column({ type: 'simple-json' })
  modules: BusinessModules;

  /** Процент начисления бонусов от суммы чека */
  @Column({ type: 'integer', default: 5 })
  bonusPercent: number;

  /** Максимальная доля чека, которую можно оплатить бонусами, % */
  @Column({ type: 'integer', default: 30 })
  bonusMaxPayPercent: number;

  /** Шаг сетки расписания, минут */
  @Column({ type: 'integer', default: 15 })
  slotStep: number;

  /** Свои шаблоны сообщений клиентам: { appointment: '…', … }. Пусто — стандартные на языке интерфейса. */
  @Column({ type: 'simple-json', nullable: true })
  templates: Record<string, string> | null;

  /** Счётчик номеров заказов */
  @Column({ type: 'integer', default: 0 })
  orderSeq: number;

  @CreateDateColumn()
  createdAt: Date;
}
