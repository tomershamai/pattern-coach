# Seamless grey textures for the themes (img/*.webp): 50% grey changes nothing, lighter and darker shade the colour below.
import numpy as np; from PIL import Image
N = 384; r = np.random.default_rng(7); fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')
def noise(sx, sy, seed, hp=0):
    g = np.random.default_rng(seed).normal(size=(N, N)); f = np.exp(-((fx / sx) ** 2 + (fy / sy) ** 2)); f *= 1 - np.exp(-((fx ** 2 + fy ** 2) / (hp ** 2 + 1e-9))) if hp else 1
    x = np.fft.ifft2(np.fft.fft2(g) * f).real; return (x - x.mean()) / x.std()
def save(x, name, amp): Image.fromarray(np.uint8(np.clip(128 + x * amp, 0, 255))).save(f'img/{name}.webp', quality=62)
Y, X = np.mgrid[0:N, 0:N] / N
save(noise(150, 150, 1, 20) * .8 + noise(9, 60, 2) * .35 + noise(60, 9, 3) * .35, 'felt', 26)
rings = np.sin(2 * np.pi * (11 * Y + .55 * noise(2, 3, 4))); save(rings * .55 + noise(5, 130, 5, 12) * .75 + noise(3, 5, 6) * .3, 'wood', 30)
v = 1 - np.abs(noise(5, 5, 8) + .35 * noise(16, 16, 9)); v2 = 1 - np.abs(noise(9, 9, 10)); save(np.clip(v, 0, 1) ** 9 * -2.6 + np.clip(v2, 0, 1) ** 14 * 1.6 + noise(4, 4, 11) * .35, 'marble', 34)
save(noise(170, 170, 12, 40) * .7 + noise(6, 6, 13) * .4, 'paper', 15)
c = 1 - np.abs(noise(9, 9, 14) * .8 + noise(6, 6, 15) * .3); save(np.clip(c, 0, 1) ** 7 * 2.3 - .5, 'water', 34)
