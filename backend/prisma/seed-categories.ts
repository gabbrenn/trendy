import { PrismaClient } from '@prisma/client';

interface CategorySeedItem {
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  children?: Array<{
    name: string;
    slug: string;
    description: string;
    sortOrder: number;
  }>;
}

const TRENDY_CATEGORIES: CategorySeedItem[] = [
  {
    name: 'Intimate Wellness',
    slug: 'intimate-wellness',
    description: 'Body-safe silicone wellness devices and pleasure essentials.',
    sortOrder: 1,
    children: [
      {
        name: 'Vibrators & Massagers',
        slug: 'vibrators-and-massagers',
        description: 'Whisper-quiet, medical-grade silicone vibrators and personal massagers.',
        sortOrder: 1,
      },
      {
        name: 'Couples Pleasure',
        slug: 'couples-pleasure',
        description: 'App-controlled and dual-stimulation devices designed for partners.',
        sortOrder: 2,
      },
      {
        name: 'Kegel & Pelvic Care',
        slug: 'kegel-and-pelvic-care',
        description: 'Weighted pelvic floor trainers and intimate wellness kits.',
        sortOrder: 3,
      },
    ],
  },
  {
    name: 'Lingerie',
    slug: 'lingerie',
    description: 'Luxury lace, satin, and confidence-boosting intimate apparel.',
    sortOrder: 2,
    children: [
      {
        name: 'Lingerie Sets',
        slug: 'lingerie-sets',
        description: 'Matching bra, garter, and brief sets in lace and mesh.',
        sortOrder: 1,
      },
      {
        name: 'Bodysuits & Teddies',
        slug: 'bodysuits-and-teddies',
        description: 'Sculpting sheer and satin bodysuits for intimate evenings.',
        sortOrder: 2,
      },
      {
        name: 'Satin Sleepwear',
        slug: 'satin-sleepwear',
        description: 'Silk-touch robes, slips, and camisole sets.',
        sortOrder: 3,
      },
    ],
  },
  {
    name: 'Personal Care',
    slug: 'personal-care',
    description: 'Dermatologist-tested lubricants, massage oils, and gentle intimate care.',
    sortOrder: 3,
    children: [
      {
        name: 'Lubricants & Gels',
        slug: 'lubricants-and-gels',
        description: 'Water-based, silicone-based, and warming intimate lubricants.',
        sortOrder: 1,
      },
      {
        name: 'Massage Oils & Candles',
        slug: 'massage-oils-and-candles',
        description: 'Warming body oils and skin-safe massage candles.',
        sortOrder: 2,
      },
      {
        name: 'Intimate Hygiene',
        slug: 'intimate-hygiene',
        description: 'pH-balanced washes and gentle toy-cleaning mists.',
        sortOrder: 3,
      },
    ],
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    description: 'Sensual extras, silk restraints, and discreet storage essentials.',
    sortOrder: 4,
    children: [
      {
        name: 'Bondage & Restraints',
        slug: 'bondage-and-restraints',
        description: 'Beginner-friendly satin cuffs, ties, and soft restraint kits.',
        sortOrder: 1,
      },
      {
        name: 'Blindfolds & Teasers',
        slug: 'blindfolds-and-teasers',
        description: 'Silk eye masks, feather ticklers, and sensory play accessories.',
        sortOrder: 2,
      },
      {
        name: 'Storage & Toy Care',
        slug: 'storage-and-cleaning',
        description: 'Discreet travel pouches, locks, and antibacterial cleaners.',
        sortOrder: 3,
      },
    ],
  },
];

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  let createdParents = 0;
  let createdChildren = 0;

  try {
    for (const parentItem of TRENDY_CATEGORIES) {
      const existingParent = await prisma.category.findUnique({
        where: { slug: parentItem.slug },
        select: { id: true },
      });

      const parent =
        existingParent ??
        (await prisma.category.create({
          data: {
            name: parentItem.name,
            slug: parentItem.slug,
            description: parentItem.description,
            sortOrder: parentItem.sortOrder,
            isActive: true,
          },
          select: { id: true },
        }));

      if (!existingParent) {
        createdParents += 1;
      }

      for (const childItem of parentItem.children ?? []) {
        const existingChild = await prisma.category.findUnique({
          where: { slug: childItem.slug },
          select: { id: true },
        });

        if (!existingChild) {
          await prisma.category.create({
            data: {
              name: childItem.name,
              slug: childItem.slug,
              description: childItem.description,
              parentId: parent.id,
              sortOrder: childItem.sortOrder,
              isActive: true,
            },
          });
          createdChildren += 1;
        }
      }
    }

    console.log(
      `Category seed complete: ${createdParents} parent categories and ${createdChildren} subcategories created.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : 'Failed to seed categories.';
  console.error(message);
  process.exit(1);
});
