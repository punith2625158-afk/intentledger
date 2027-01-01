"""Differential tests: Python walks up from resources, JS down from grants."""
import itertools
import json
import random
import subprocess
import unittest
from pathlib import Path
from permission_graph import Action, audit

ROOT = Path(__file__).resolve().parents[1]


def reference(c, plan):
    return audit(c['resources'], c['principals'], [tuple(x.split()) for x in c['allowed']],
                 [Action(*x.split()) for x in plan], [tuple(x.split()) for x in c['required']])


def optimum(c):
    plan = c['plan']
    for cost in range(len(plan)+len(c['required'])+1):
        for count in range(min(cost,len(plan))+1):
            for drops in itertools.combinations(range(len(plan)), count):
                keep = [a for i,a in enumerate(plan) if i not in drops]
                try:
                    r = reference(c, keep)
                except ValueError:
                    continue
                missing = [x for x in c['required'] if tuple(x.split()) not in r['visible']]
                for subset in itertools.combinations(missing,cost-count):
                    candidate = keep+['grant '+r+' '+p for p,r in map(str.split,subset)]
                    if reference(c,candidate)['status']=='Passed':
                        return cost


class GraphTests(unittest.TestCase):
    def test_differential(self):
        rng = random.Random(27)
        actions = ['attach a b','attach b c','attach a c','detach a b','detach b c',
                   'grant c P','grant b Q','grant a P','grant a Q','revoke c P','revoke a P']
        pairs = [p+' '+r for p in 'PQ' for r in 'abc']
        cases = []
        for _ in range(1200):
            allowed = rng.sample(pairs,rng.randint(2,6))
            cases.append(dict(resources=list('abc'),principals=list('PQ'),allowed=allowed,
                              required=allowed[:rng.randint(1,len(allowed))],plan=rng.choices(actions,k=rng.randrange(8))))
        node = """const P=require('./dist/policy');
        console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0,'utf8')).map(P.solve)))"""
        results = json.loads(subprocess.check_output(['node','-e',node],input=json.dumps(cases),
                                                    text=True,cwd=ROOT))
        self.assertEqual(len(cases),len(results))
        for c, result in zip(cases,results):
            with self.subTest(case=c):
                ref = reference(c,c['plan'])
                actual = result['original']
                self.assertEqual(actual['status'],ref['status'])
                self.assertEqual([(x['step'],*x['pair'].split()) for x in actual['exposures']],
                                 ref['exposures'])
                for i,frame in enumerate(actual['frames']):
                    self.assertEqual(frame,[' '.join(x) for x in reference(c,c['plan'][:i])['visible']])
                if ref['status']!='Passed':
                    self.assertTrue(result['optimal'])
                    b = result['best']
                    self.assertEqual(reference(c,b['plan'])['status'],'Passed')
                    self.assertEqual(b['cost'],len(b['removed'])+len(b['appended']))
                    self.assertEqual(b['cost'],optimum(c))
