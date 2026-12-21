import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S, useTheme } from '../../src/theme';
import { GameRow } from '../../src/selfgame/arena';
import { useGames } from '../../src/selfgame/store';
import { Segmented, gameStyles } from '../../src/selfgame/ui';

export default function History() {
  useTheme();
  const { bottom } = useSafeAreaInsets();
  const { games, ready } = useGames();
  const [filter, setFilter] = useState<'all' | 'live' | 'done'>('all');
  const groups = [
    { id: 'live', title: 'В игре' },
    { id: 'done', title: 'Завершённые' },
  ].filter(group => filter === 'all' || group.id === filter);
  return <ScrollView style={{ flex: 1, backgroundColor: C.ink }}
    contentContainerStyle={[gameStyles.content, { paddingTop: S.lg, paddingBottom: bottom + S.xxl }]}>
    <Segmented value={filter} onChange={setFilter} items={[
      { id: 'all', label: 'Все' }, { id: 'live', label: 'В игре' }, { id: 'done', label: 'Завершённые' }
    ]} />
    {ready && groups.map(group => {
      const items = games.filter(game => game.status === group.id);
      if (!items.length && filter === 'all') return null;
      return <View key={group.id}>
        {filter === 'all' && <Text style={gameStyles.heading}>{group.title}</Text>}
        {items.map(game => <GameRow key={game.id} game={game} />)}
        {!items.length && <Text style={gameStyles.meta}>{filter === 'live' ? 'Нет активных игр' : 'Нет завершённых игр'}</Text>}
      </View>;
    })}
    {ready && filter === 'all' && !games.length && <Text style={gameStyles.meta}>Здесь появятся ваши игры.</Text>}
  </ScrollView>;
}
