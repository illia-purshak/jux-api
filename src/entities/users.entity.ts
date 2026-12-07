import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { UserCredentails } from './userCredentials.entity.js';
import { Room } from './room.entity.js';
import { RoomMembers } from './roomMembers.entity.js';
import { ApiHideProperty } from '@nestjs/swagger';

@Entity('user')
export class User {
  /** @example 7 */
  @PrimaryGeneratedColumn()
  public id: number;

  /**
   * Unique user name; empty for guests
   * @example "john"
   */
  @Column({ nullable: true, unique: true, length: 20 })
  public name?: string;

  /**
   * Unique email; empty for guests
   * @example "john@example.com"
   */
  @Column({ nullable: true, unique: true })
  public email?: string;

  /**
   * True while the user has neither name nor email
   * @example false
   */
  @Column({
    type: 'boolean',
    asExpression: '"name" IS NULL AND "email" IS NULL',
    generatedType: 'STORED',
  })
  public readonly isGuest: boolean;

  @UpdateDateColumn()
  public updatedAt: Date;

  @CreateDateColumn()
  public createdAt: Date;

  @ApiHideProperty()
  @OneToOne(() => UserCredentails, (credentials) => credentials.user, { cascade: true })
  credentials: Relation<UserCredentails>;

  @ApiHideProperty()
  @OneToMany(() => Room, (room) => room.owner)
  ownedRooms: Relation<Room[]>;

  @ApiHideProperty()
  @OneToMany(() => RoomMembers, (room_members) => room_members.member)
  roomsMember: Relation<RoomMembers[]>;
}
