import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { Room } from '@entities/room.entity.js';
import { createApp, expectNoSecrets, registerToken } from './e2e.helpers.js';

describe('Room (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    app = await createApp();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('without token -> 401', () => {
    it('POST /rooms', () =>
      http().post('/api/v1/rooms').send({ name: 'r', accessBy: 'public' }).expect(401));
    it('PATCH /rooms/:id', () => http().patch('/api/v1/rooms/1').send({ name: 'r' }).expect(401));
    it('DELETE /rooms/:id', () => http().delete('/api/v1/rooms/1').expect(401));
  });

  describe("someone else's room", () => {
    let roomId: number;
    let strangerToken: string;

    beforeEach(async () => {
      const ownerToken = await registerToken(app, 'owner');
      strangerToken = await registerToken(app, 'stranger');
      const room = await http()
        .post('/api/v1/rooms')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'owned', accessBy: 'public' })
        .expect(201);
      roomId = room.body.id;
    });

    const roomInDb = () => app.get(DataSource).getRepository(Room).findOneBy({ id: roomId });

    it('PATCH is refused and the room is unchanged', async () => {
      const before = await roomInDb();
      await http()
        .patch(`/api/v1/rooms/${roomId}`)
        .set('Authorization', `Bearer ${strangerToken}`)
        .send({ name: 'hacked' })
        .expect(404);
      expect(await roomInDb()).toEqual(before);
    });

    it('DELETE is refused and the room stays', async () => {
      const before = await roomInDb();
      await http()
        .delete(`/api/v1/rooms/${roomId}`)
        .set('Authorization', `Bearer ${strangerToken}`)
        .expect(404);
      expect(await roomInDb()).toEqual(before);
    });
  });

  describe('guest', () => {
    let guestAuth: string;

    beforeEach(async () => {
      const guest = await http().post('/api/v1/auth/guest').expect(201);
      guestAuth = `Bearer ${guest.body.accessToken as string}`;
    });

    it('POST /rooms -> 403 and no room is created', async () => {
      await http()
        .post('/api/v1/rooms')
        .set('Authorization', guestAuth)
        .send({ name: 'r', accessBy: 'public' })
        .expect(403);
      expect(await app.get(DataSource).getRepository(Room).count()).toBe(0);
    });

    it('GET /rooms and GET /rooms/:id stay available', async () => {
      const ownerToken = await registerToken(app, 'owner');
      const room = await http()
        .post('/api/v1/rooms')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'owned', accessBy: 'public' })
        .expect(201);

      await http().get('/api/v1/rooms').set('Authorization', guestAuth).expect(200);
      await http().get(`/api/v1/rooms/${room.body.id}`).set('Authorization', guestAuth).expect(200);
    });
  });

  it('responses never contain passwordHash / refreshTokenHash', async () => {
    const token = await registerToken(app, 'owner');
    const created = await http()
      .post('/api/v1/rooms')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'owned', accessBy: 'public' })
      .expect(201);
    expectNoSecrets(created);

    expectNoSecrets(await http().get('/api/v1/rooms').expect(200));
    expectNoSecrets(await http().get(`/api/v1/rooms/${created.body.id}`).expect(200));
  });
});
