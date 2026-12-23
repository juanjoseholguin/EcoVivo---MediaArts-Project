# EcoVivo

![The EcoVivo aquarium with three drawings swimming in it](docs/aquarium.jpg)

EcoVivo is an interactive installation about endangered animals of the Pacific Ocean. You draw one on paper, take a photo, and your drawing starts swimming in an aquarium shared with everyone else's.

**[Open the aquarium](https://eco-vivo-media-arts-project.vercel.app)** (the interface is in Spanish)

## How it works

1. Upload a photo or scan of your drawing, or drop the file on the page.
2. Give your creature a name, or leave it blank and let the aquarium pick one.
3. It gets one of five ways of swimming at random: straight, in waves, in circles, drifting or in zigzag.
4. The drawing is saved, so it is still there the next time someone opens the page.

A PNG with a transparent background looks best. A scan keeps its white paper around the animal.

## Built with

- One HTML page with plain CSS and JavaScript. No framework and no build step.
- Two Vercel functions: `api/upload.js` saves a drawing and `api/images.js` lists them all.
- Cloudinary stores the images, along with each creature's name, size and starting position.

Vercel rejects uploads over 4.5 MB, and phone photos often go past that. The page shrinks anything over 3 MB before sending it.

## Run it locally

You need Node, the [Vercel CLI](https://vercel.com/docs/cli) and a free Cloudinary account.

```bash
git clone https://github.com/juanjoseholguin/EcoVivo---MediaArts-Project.git
cd EcoVivo---MediaArts-Project
npm install
```

Create a `.env` file with your own keys:

```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_UPLOAD_FOLDER=ecovivo
```

Then start it:

```bash
npm run dev
```
