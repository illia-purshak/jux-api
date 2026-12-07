import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './users.entity.js';
import { RoomMembers } from './roomMembers.entity.js';
import { ApiHideProperty } from '@nestjs/swagger';

export enum RoomAccessByEnum {
  public = 'public',
  private = 'private',
  // TODO: only for autorized users
  // TODO: by password
}

@Entity('room')
export class Room {
  /** @example 1 */
  @PrimaryGeneratedColumn()
  public id: number;

  /** @example "Friday movie night" */
  @Column({ type: 'varchar', length: 255 })
  public name: string;

  /**
   * Who can join the room
   * @example "public"
   */
  @Column({ type: 'varchar', enum: RoomAccessByEnum, default: 'public' })
  public accessBy: RoomAccessByEnum;

  /**
   * Code to join the room; returned only when the room is created
   * @example "K7Q2ZD"
   */
  @Column({ select: false, unique: true, type: 'varchar' })
  public invitationCode: string;

  /**
   * Id of the user who created the room
   * @example 7
   */
  @Column()
  public ownerId: number;

  @UpdateDateColumn()
  public updatedAt: Date;

  @CreateDateColumn()
  public createdAt: Date;

  /** Room owner; included only in the create response */
  @ManyToOne(() => User, (user) => user.ownedRooms, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: Relation<User>;

  @ApiHideProperty()
  @OneToMany(() => RoomMembers, (room_members) => room_members.room, { cascade: true })
  members: Relation<RoomMembers[]>;
}
