"""Rebuild the small offline clause classifier. No user data."""
import json
from pathlib import Path
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.linear_model import LogisticRegression

groups = {
    'required': ['must receive','must get','needs','requires','should receive','needs access to','must read','needs to see','must have access to','must be sent'],
    'allowed': ['may see','can read','may receive','is allowed to read','can access','may access','can see','is permitted to receive','may read','is allowed to see'],
    'private': ['must not see','cannot read','must never receive','may not access','is forbidden to see','cannot see','must not read','must not receive','can never access','is denied access to'],
}
v = CountVectorizer(token_pattern=r'(?u)\b\w+\b',ngram_range=(1,2),binary=True)
X = v.fit_transform([s for group in groups.values() for s in group])
model = LogisticRegression(C=10, max_iter=500).fit(X,[k for k,g in groups.items() for _ in g])
data = dict(labels=model.classes_.tolist(),terms=v.get_feature_names_out().tolist(),
            weights=model.coef_.round(6).tolist(),bias=model.intercept_.round(6).tolist())
(Path(__file__).resolve().parents[1]/'dist'/'model.js').write_text(
    'const clauseModel = '+json.dumps(data,indent=2)+';\n')
