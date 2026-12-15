using System;
using System.Collections.Generic;
using Unity.Collections;
using Unity.Netcode;

namespace Overcooked
{
    internal struct Oc2OnlineItem : INetworkSerializable, IEquatable<Oc2OnlineItem>
    {
        private byte _flags;
        private byte _kind;
        private byte _prep;
        private FixedString64Bytes _ingredient;
        private FixedString128Bytes _plated;
        private FixedString128Bytes _contents;

        public static Oc2OnlineItem FromItem(KitchenItemData item)
        {
            if (item == null) return default;

            return new Oc2OnlineItem
            {
                _flags = (byte)(1 | (item.isDirty ? 2 : 0) | (item.isBurning ? 4 : 0)),
                _kind = (byte)item.kind,
                _prep = (byte)item.prepState,
                _ingredient = new FixedString64Bytes(item.ingredientId ?? string.Empty),
                _plated = PackTokens(item.platedTokens),
                _contents = PackTokens(item.contentTokens),
            };
        }

        public KitchenItemData ToItem()
        {
            if ((_flags & 1) == 0) return null;

            return new KitchenItemData
            {
                kind = (HeldItemKind)_kind,
                prepState = (IngredientPrepState)_prep,
                isDirty = (_flags & 2) != 0,
                isBurning = (_flags & 4) != 0,
                ingredientId = _ingredient.IsEmpty ? null : _ingredient.ToString(),
                platedTokens = UnpackTokens(_plated),
                contentTokens = UnpackTokens(_contents),
            };
        }

        public bool Equals(Oc2OnlineItem other)
        {
            return _flags == other._flags && _kind == other._kind && _prep == other._prep &&
                _ingredient.Equals(other._ingredient) && _plated.Equals(other._plated) &&
                _contents.Equals(other._contents);
        }

        public void NetworkSerialize<T>(BufferSerializer<T> serializer) where T : IReaderWriter
        {
            serializer.SerializeValue(ref _flags);
            if ((_flags & 1) == 0)
            {
                if (serializer.IsReader) this = default;
                return;
            }

            serializer.SerializeValue(ref _kind);
            serializer.SerializeValue(ref _prep);
            serializer.SerializeValue(ref _ingredient);
            serializer.SerializeValue(ref _plated);
            serializer.SerializeValue(ref _contents);
        }

        private static FixedString128Bytes PackTokens(List<string> tokens)
        {
            if (tokens == null || tokens.Count == 0) return default;
            // IDs are catalog tokens and cannot contain a line break.
            return new FixedString128Bytes(string.Join("\n", tokens));
        }

        private static List<string> UnpackTokens(FixedString128Bytes tokens)
        {
            return tokens.IsEmpty ? new List<string>() : new List<string>(tokens.ToString().Split('\n'));
        }
    }
}
