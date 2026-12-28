import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

const publicUser = { id: true, email: true, name: true, role: true, createdAt: true } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: publicUser,
    });
  }

  async create(dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    await this.ensureEmailFree(email);
    return this.prisma.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash: await bcrypt.hash(dto.password, 12),
      },
      select: publicUser,
    });
  }

  async update(id: string, dto: UpdateUserDto) {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Usuário não encontrado.');
    const email = dto.email?.trim().toLowerCase();
    if (email && email !== current.email) await this.ensureEmailFree(email);
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(email ? { email } : {}),
        ...(dto.password ? { passwordHash: await bcrypt.hash(dto.password, 12) } : {}),
      },
      select: publicUser,
    });
  }

  async remove(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException('Você não pode excluir o próprio usuário.');
    const total = await this.prisma.user.count();
    if (total <= 1) throw new BadRequestException('O painel precisa de pelo menos um usuário.');
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Usuário não encontrado.');
    await this.prisma.user.delete({ where: { id } });
    return { ok: true };
  }

  private async ensureEmailFree(email: string) {
    const taken = await this.prisma.user.findUnique({ where: { email } });
    if (taken) throw new ConflictException('Já existe um usuário com este e-mail.');
  }
}
