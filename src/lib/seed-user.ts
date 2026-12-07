import { getPrisma } from "@/lib/prisma";
import { DEFAULT_CATEGORIES } from "@/lib/format";

/**
 * Seeds default expense & income categories for a user if they have none yet.
 */
export async function ensureUserDefaultCategories(
  userId: string
): Promise<void> {
  const prisma = getPrisma();
  const existingCount = await prisma.category.count({ where: { userId } });
  if (existingCount > 0) return;

  await prisma.category.createMany({
    data: DEFAULT_CATEGORIES.map((cat) => ({
      userId,
      name: cat.name,
      type: cat.type,
      color: cat.color,
      icon: cat.icon,
      isDefault: true,
    })),
    skipDuplicates: true,
  });
}
