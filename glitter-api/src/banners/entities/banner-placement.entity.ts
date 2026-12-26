import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BannerEntity } from './banner.entity';

/**
 * Where a banner can show on the storefront home page:
 *  - home_hero:      the main slider
 *  - home_secondary: the spotlight block (Showcase layout)
 *  - home_top / home_middle: full-width promo strips between sections
 *    (these replaced the old separate "Advertisements" feature)
 */
export type BannerPlacement =
  | 'home_hero'
  | 'home_secondary'
  | 'home_top'
  | 'home_middle';

export const BANNER_PLACEMENTS: BannerPlacement[] = [
  'home_hero',
  'home_secondary',
  'home_top',
  'home_middle',
];

@Entity('banner_placements')
export class BannerPlacementEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'banner_id' })
  bannerId!: string;

  @ManyToOne(() => BannerEntity, (banner) => banner.placements, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'banner_id' })
  banner!: BannerEntity;

  @Index()
  @Column({
    type: 'enum',
    enum: BANNER_PLACEMENTS,
    name: 'placement_location',
  })
  placementLocation!: BannerPlacement;

  @Column({ type: 'int', default: 0, name: 'display_order' })
  displayOrder!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
