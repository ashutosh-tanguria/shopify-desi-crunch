"""Removes the faint full-width haze left by the shadow catcher and feathers shadow pixels at the frame edge."""
import sys, glob, numpy as np
from PIL import Image
FLOOR = 14
for f in sys.argv[1:]:
    im = np.array(Image.open(f).convert('RGBA')).astype(np.float32)
    a = im[:, :, 3]
    h, w = a.shape
    a2 = np.clip((a - FLOOR) * 255 / (255 - FLOOR), 0, 255)
    x = np.minimum(np.arange(w), np.arange(w)[::-1])
    y = np.arange(h)[::-1]
    t = np.clip(np.minimum(x[None, :], y[:, None]) / 90, 0, 1)
    ramp = t * t * (3 - 2 * t)
    shadow = a2 < 170
    im[:, :, 3] = np.where(shadow, a2 * ramp, a2)
    Image.fromarray(np.round(im).astype(np.uint8)).save(f, 'WEBP', quality=86, alpha_quality=95, method=5)
print('cleaned', len(sys.argv) - 1)
