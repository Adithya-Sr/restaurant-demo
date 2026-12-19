import type { City } from '../constants.js';

// Stock photos from Unsplash, linked by URL.
const PHOTOS = {
  curry: '1585937421612-70a008356fbe',
  vegBiryani: '1563379091339-03b21ab4a4f8',
  chickenBiryani: '1589302168068-964664d93dc0',
  dosa: '1668236543090-82eba5ee5976',
  idli: '1589301760014-d929f3979dbc',
  thali: '1546833999-b9f581a1996d',
  margherita: '1574071318508-1cdbab80d002',
  chickenPizza: '1565299624946-b28f40a0ae38',
  pasta: '1621996346565-e3dbc646d9a9',
  brownieSundae: '1624353365286-3f8d62daad51',
  butterChicken: '1603894584373-5ac82b2ae398',
  paneerCurry: '1631452180519-c014fe946bc7',
  kebabs: '1599487488170-d11ec9c172f0',
} as const;

type Photo = keyof typeof PHOTOS;

export const photo = (key: Photo, width: number) => `https://images.unsplash.com/photo-${PHOTOS[key]}?auto=format&fit=crop&w=${width}&q=70`;

/** category, name, description, price in rupees, vegetarian, photo */
type MenuSeed = [category: string, name: string, description: string, price: number, isVeg: boolean, image?: Photo];

interface RestaurantSeed {
  name: string;
  owner: string;
  description: string;
  cuisines: string[];
  city: City;
  area: string;
  address: string;
  image: Photo;
  rating: number;
  ratingCount: number;
  /** Money here is in rupees. */
  priceForTwo: number;
  deliveryFee: number;
  minOrder: number;
  deliveryMinutes: number;
  menu: MenuSeed[];
}

/** Deliberately small: one restaurant per city. Owners can add dishes in the app. */
export const RESTAURANTS: RestaurantSeed[] = [
  {
    name: 'Dosa Darbar', owner: 'Lakshmi Iyer', description: 'Crisp dosas, soft idlis and filter coffee, made fresh all day.',
    cuisines: ['South Indian'], city: 'Bengaluru', area: 'Jayanagar', address: '27, 11th Main, 4th Block, Jayanagar',
    image: 'dosa', rating: 4.6, ratingCount: 1240, priceForTwo: 250, deliveryFee: 25, minOrder: 99, deliveryMinutes: 28,
    menu: [
      ['Dosas', 'Masala Dosa', 'Golden dosa with spiced potato, coconut chutney and sambar', 95, true, 'dosa'],
      ['Dosas', 'Ghee Roast Dosa', 'Extra-crisp dosa roasted in ghee', 120, true],
      ['Meals', 'Idli (2 pcs)', 'Steamed rice cakes with fresh coconut chutney', 55, true, 'idli'],
      ['Meals', 'South Indian Thali', 'Rice, sambar, two vegetables, chapati and curd', 180, true, 'thali'],
    ],
  },
  {
    name: 'Marine Slice Pizzeria', owner: 'Farah Contractor', description: 'Blistered sourdough pizzas and comforting pasta.',
    cuisines: ['Pizza', 'Italian'], city: 'Mumbai', area: 'Bandra West', address: 'Hill Road, Bandra West',
    image: 'margherita', rating: 4.5, ratingCount: 980, priceForTwo: 800, deliveryFee: 45, minOrder: 199, deliveryMinutes: 35,
    menu: [
      ['Pizza', 'Margherita', 'Tomato, mozzarella and basil', 349, true, 'margherita'],
      ['Pizza', 'BBQ Chicken Pizza', 'Smoky chicken, red onion and coriander', 459, false, 'chickenPizza'],
      ['Pasta', 'Penne Arrabbiata', 'Tomato, garlic and chilli, finished with parmesan', 299, true, 'pasta'],
      ['Desserts', 'Brownie with Ice Cream', 'Warm brownie, vanilla ice cream and chocolate sauce', 199, true, 'brownieSundae'],
    ],
  },
  {
    name: 'Purani Dilli Rasoi', owner: 'Imran Qureshi', description: 'Slow-cooked gravies and tandoor breads from the old city.',
    cuisines: ['North Indian', 'Mughlai'], city: 'Delhi', area: 'Chandni Chowk', address: 'Gali Kababian, Chandni Chowk',
    image: 'curry', rating: 4.4, ratingCount: 3100, priceForTwo: 600, deliveryFee: 30, minOrder: 199, deliveryMinutes: 38,
    menu: [
      ['Curries', 'Butter Chicken', 'Tandoori chicken in a silky tomato and butter gravy', 329, false, 'butterChicken'],
      ['Curries', 'Paneer Butter Masala', 'Soft paneer in a rich tomato cream sauce', 279, true, 'paneerCurry'],
      ['Curries', 'Dal Makhani', 'Black lentils simmered overnight', 229, true],
      ['Breads', 'Butter Naan', 'Tandoor-baked and brushed with butter', 50, true],
    ],
  },
  {
    name: "Nawab's Biryani", owner: 'Ayesha Siddiqui', description: 'Hyderabadi dum biryani sealed and slow-cooked in small batches.',
    cuisines: ['Biryani', 'Mughlai'], city: 'Hyderabad', area: 'Banjara Hills', address: 'Road No. 10, Banjara Hills',
    image: 'chickenBiryani', rating: 4.7, ratingCount: 4200, priceForTwo: 600, deliveryFee: 30, minOrder: 199, deliveryMinutes: 36,
    menu: [
      ['Biryani', 'Chicken Dum Biryani', 'Layered with saffron rice, mint and fried onion', 299, false, 'chickenBiryani'],
      ['Biryani', 'Vegetable Biryani', 'Seasonal vegetables and saffron rice', 229, true, 'vegBiryani'],
      ['Starters', 'Chicken Skewers', 'Chargrilled and basted with spices', 279, false, 'kebabs'],
      ['Desserts', 'Double Ka Meetha', 'Fried bread in saffron milk and dry fruit', 119, true],
    ],
  },
];

export const REVIEWS: [author: string, rating: number, comment: string][] = [
  ['Karthik S.', 5, 'Arrived hot and tasted like it came straight from the kitchen.'],
  ['Priya M.', 4, 'Generous portions and good packaging. Will order again.'],
  ['Sneha K.', 4, 'Great flavour, though it took a little longer than expected.'],
  ['Rahul D.', 3, 'Good food, but I would have liked it spicier.'],
  ['Fatima A.', 5, 'Fresh ingredients and beautifully balanced.'],
];
