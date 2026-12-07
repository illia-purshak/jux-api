import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from './users.entity.js';
import { Room } from './room.entity.js';

@Entity('room_members')
@Index(['roomId'])
export class RoomMembers {
  @PrimaryColumn()
  public memberId: number;

  @PrimaryColumn()
  public roomId: number;

  @CreateDateColumn()
  public joinedAt: Date;

  @ManyToOne(() => User, (user) => user.roomsMember, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'memberId' })
  member: Relation<User>;

  @ManyToOne(() => Room, (room) => room.members, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'roomId' })
  room: Relation<Room>;
}
