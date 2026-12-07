import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, type Relation, UpdateDateColumn } from "typeorm";
import { User } from "./users.entity.js";
import { RoomMembers } from "./roomMembers.entity.js";

export enum RoomAccessByEnum {
  public = 'public',
  private = 'private',
  // TODO: only for autorized users
  // TODO: by password
}

@Entity('room')
export class Room {
  @PrimaryGeneratedColumn()
  public id: number;

  @Column({ type: 'varchar', length: 255 })
  public name: string;

  @Column({ type: 'varchar', enum: RoomAccessByEnum, default: 'public' })
  public accessBy: RoomAccessByEnum;

  @Column({ select: false, unique: true, type: 'varchar' })
  public invitationCode: string;

  @Column()
  public ownerId: number;

  @UpdateDateColumn()
  public updatedAt: Date;

  @CreateDateColumn()
  public createdAt: Date;

  @ManyToOne(() => User, (user) => user.ownedRooms, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner: Relation<User>;

  @OneToMany(() => RoomMembers, (room_members) => room_members.room)
  members: Relation<RoomMembers[]>;
}
