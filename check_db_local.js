import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/web-cocina';

const recipeSchema = new mongoose.Schema({
  title: String,
  description: String,
  image: String,
  username: String,
  category: String
});

const Recipe = mongoose.model('Recipe', recipeSchema);

async function run() {
  console.log('Conectando a MongoDB en:', MONGODB_URI);
  await mongoose.connect(MONGODB_URI);
  console.log('¡Conectado!');

  const recipes = await Recipe.find({});
  console.log('--- RECETAS EN LA BASE DE DATOS ---');
  recipes.forEach(r => {
    console.log(`ID: ${r._id}`);
    console.log(`Título: ${r.title}`);
    console.log(`Categoría: ${r.category}`);
    console.log(`Autor: ${r.username}`);
    console.log(`Imagen: ${r.image}`);
    console.log('-----------------------------------');
  });

  await mongoose.disconnect();
  console.log('Desconectado.');
}

run().catch(console.error);
