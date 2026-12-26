"""Bake a small internal sloshing basis. Requires a local PILOT checkout.
Usage: python winter/bake_modes.py path/to/PILOT/aerostudio
No Python dependency is needed to play or share a card.
"""
import base64
import sys
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(sys.argv[1]).resolve()))
from picar_panel3d import _geometry, _numpy_kernel


def tank(n):
    triangles = []
    grid = -np.cos(np.linspace(0., np.pi, n + 1))
    for axis in range(3):
        a, b, c = np.roll(np.eye(3), -axis, axis=0)
        for sign in (-1, 1):
            for i in range(n):
                for j in range(n):
                    quad = [sign*a + grid[i+u]*b + grid[j+v]*c
                            for u, v in ((0,0),(1,0),(1,1),(0,1))]
                    if sign > 0:
                        quad.reverse()  # fluid is inside, all normals point in
                    triangles.extend(([quad[0],quad[1],quad[2]], [quad[0],quad[2],quad[3]]))
    return _geometry(np.array(triangles))


def basis(g):
    n = len(g.faces)
    influence = np.empty((n, 3, n))
    _numpy_kernel(g, g.centers, 0, None, influence)
    matrix = np.zeros((n+1, n+1))
    matrix[:n,:n] = np.einsum("ijk,ij->ik", influence,g.normals)
    # The interior Neumann problem has a free density. Enforce zero net source.
    matrix[:n,-1] = 1
    matrix[-1,:n] = g.areas
    x,y,z = g.centers.T
    top = y > .9999
    modes = np.stack((np.sin(x*np.pi/2),np.sin(z*np.pi/2),np.cos(x*np.pi)*np.cos(z*np.pi)),axis=1)
    modes -= np.average(modes[top],axis=0,weights=g.areas[top])
    rhs = np.zeros((n+1,3))
    rhs[:n] = -top[:,None].astype(float)*modes
    sigma = np.linalg.solve(matrix,rhs)[:n]
    residual = matrix[:n,:n]@sigma - rhs[:n]
    print('panels',n,'max normal residual',abs(residual).max(),'net source',abs(g.areas@sigma).max())
    assert abs(residual).max()<.003 and abs(g.areas@sigma).max()<1.e-9
    return sigma


def bake(n=12, dims=17):
    g = tank(n)
    sigma = basis(g)
    grid = np.linspace(-.97,.97,dims)
    z,y,x = np.meshgrid(grid,grid,grid,indexing='ij')
    pos = np.array([x.ravel(),y.ravel(),z.ravel()]).T.copy()
    result = np.empty((3,len(pos),3))
    for v, strengths in zip(result, sigma.T):
        _numpy_kernel(g, pos, -1, strengths, v)
    # Independent harmonic solution for the first standing-wave mode.
    x,y,z = pos.T
    k = np.pi/2
    ref = np.stack((np.cos(k*x)*np.cosh(k*(y+1)),np.sin(k*x)*np.sinh(k*(y+1)),x*0),axis=1)/np.sinh(2*k)
    err = np.sqrt(np.mean((result[0]-ref)**2))
    print('first mode component RMS',err,'max absolute velocity',np.max(np.abs(result)))
    assert err<.05 and np.max(np.abs(result))<1.55
    raw = np.round(result*20000).astype('<i2').tobytes()
    data = base64.b64encode(raw).decode('ascii')
    path = Path(__file__).with_name('tank-modes.js')
    path.write_text(f'// PILOT cube, {len(g.faces)} inward panels. See bake_modes.py.\n'
                    f'const tankBasis={{n:{dims},limit:.97,scale:20000,raw:"{data}"}};\n',encoding='ascii')


if __name__ == '__main__':
    bake()
