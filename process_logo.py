from PIL import Image
import numpy as np

img = Image.open("public/logo-new.png").convert("RGBA")
arr = np.array(img)
r, g, b, a = arr[:,:,0], arr[:,:,1], arr[:,:,2], arr[:,:,3]
is_bg = (r < 50) & (g < 45) & (b < 65)
is_fg = ~is_bg
y_indices, x_indices = np.where(is_fg)
ymin, ymax = y_indices.min(), y_indices.max()
xmin, xmax = x_indices.min(), x_indices.max()

cropped = img.crop((xmin, ymin, xmax + 1, ymax + 1))
target_h = 64
c_w, c_h = cropped.size
scale = target_h / float(c_h)
target_w = int(c_w * scale)
resized = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

canvas = Image.new("RGBA", (320, 96), (0, 0, 0, 0))
paste_x = (320 - target_w) // 2
paste_y = (96 - target_h) // 2

res_arr = np.array(resized)
mask = res_arr[:,:,3] > 10
res_arr[mask, 0] = 244
res_arr[mask, 1] = 211
res_arr[mask, 2] = 217

recolored = Image.fromarray(res_arr, "RGBA")
canvas.paste(recolored, (paste_x, paste_y), recolored)
canvas.save("public/logo-nav.png")
print("Saved public/logo-nav.png successfully.")
